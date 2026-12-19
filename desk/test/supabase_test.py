"""Supabase client, against a pretend Supabase (no network). Sign in with a code, ideas + votes, error reports, encrypted backup."""
import json, re, sys
from playwright.sync_api import sync_playwright
URL = 'https://fake.supabase.co'
ANON = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.x'
db = {'ideas': [{'id': 'i1', 'title': 'Widget', 'body': None, 'category': 'idea', 'status': 'planned', 'vote_count': 2, 'created_at': '2026-01-01'}], 'votes': set(), 'logs': [], 'vaults': [], 'otp': None, 'calls': []}
def jwt(): return 'h.' + 'eyJzdWIiOiJ1MSJ9' + '.s'
def handler(route, req):
    u = req.url.replace(URL, ''); m = req.method; db['calls'].append(m + ' ' + u.split('?')[0])
    body = json.loads(req.post_data) if req.post_data else None
    def ok(j, s=200): route.fulfill(status=s, content_type='application/json', body=json.dumps(j), headers={'access-control-allow-origin': '*'})
    if m == 'OPTIONS': return route.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'})
    if u.startswith('/auth/v1/otp'): db['otp'] = '123456'; return ok({})
    if u.startswith('/auth/v1/verify'): return ok({'access_token': jwt(), 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': 'u1', 'email': body['email']}}) if body['token'] == '123456' else ok({'msg': 'Token has expired or is invalid'}, 403)
    if u.startswith('/auth/v1/logout'): return ok({})
    if u.startswith('/rest/v1/suggestion_votes'):
        if m == 'GET': return ok([{'suggestion_id': x} for x in db['votes']])
        if m == 'POST': db['votes'].add(body['suggestion_id']); return ok({}, 201)
        if m == 'DELETE': db['votes'].clear(); return ok({})
    if u.startswith('/rest/v1/suggestions'):
        if m == 'GET': return ok(db['ideas'])
        rows = body if isinstance(body, list) else [body]
        for r in rows: db['ideas'].append({**r, 'id': 'n%d' % len(db['ideas']), 'status': 'new', 'vote_count': 0, 'created_at': 'now'})
        return ok({}, 201)
    if u.startswith('/rest/v1/app_logs'): db['logs'] += (body if isinstance(body, list) else [body]); return ok({}, 201)
    if u.startswith('/rest/v1/vaults'):
        if m == 'GET': return ok([{'id': 'v1', 'rev': 1, 'iv': db['vaults'][0]['iv'], 'ciphertext': db['vaults'][0]['ciphertext'], 'updated_at': 'x'}] if db['vaults'] else [])
        if m == 'POST': db['vaults'].append(body); return ok({}, 201)
        if m == 'PATCH': db['vaults'][0].update(body); return ok({})
    return ok({'message': 'unhandled ' + u}, 404)
res = []
def check(n, c): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    def cfg(route):
        r = route.fetch(); route.fulfill(response=r, body=re.sub(r"const OWESTAR_SUPABASE = \{[^}]*\};", "const OWESTAR_SUPABASE = { url: '%s', anon: '%s' };" % (URL, ANON), r.text()))
    pg.route('**/config.js', cfg); pg.route(URL + '/**', handler)
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1500)
    try: pg.click('[data-a=startempty]', timeout=2000)
    except Exception: pass
    pg.evaluate("S.settings.notify=S.settings.notify||{};S.settings.notify.asked=true;modal=null;go({v:'settings'})"); pg.wait_for_timeout(500)
    check('settings shows Cloud and feedback', 'Cloud and feedback' in pg.evaluate('document.body.textContent'))
    pg.screenshot(path='/tmp/t/sb_settings.png', full_page=True)
    # sign in
    pg.click('[data-a=sb][data-k=in]'); pg.fill('#sb-email', 'me@example.com'); pg.click('[data-k=send]'); pg.wait_for_selector('#sb-code', timeout=3000)
    pg.fill('#sb-code', '000000'); pg.click('[data-k=verify]'); pg.wait_for_timeout(500)
    check('wrong code shows an error', 'invalid' in pg.inner_text('.err').lower() or 'expired' in pg.inner_text('.err').lower())
    pg.fill('#sb-code', '123456'); pg.keyboard.press('Enter'); pg.wait_for_timeout(700)
    check('signed in (session stored)', pg.evaluate("SB.user() && SB.user().email") == 'me@example.com')
    check('session is NOT in the synced app data', 'access' not in pg.evaluate("localStorage.getItem('owestar.app.v1')||''"))
    pg.evaluate("go({v:'settings'})"); pg.wait_for_timeout(300)
    check('settings shows the email', 'me@example.com' in pg.evaluate('document.body.textContent'))
    # ideas
    pg.click('[data-k=ideas]'); pg.wait_for_selector('text=Widget', timeout=3000)
    pg.fill('#sb-title', 'Dark chart colours'); pg.fill('#sb-body', 'please'); pg.click('[data-k=post]'); pg.wait_for_timeout(800)
    check('idea posted and listed', any(i['title'] == 'Dark chart colours' for i in db['ideas']) and 'Dark chart colours' in pg.inner_text('body'))
    pg.click('[data-k=vote][data-v=i1]'); pg.wait_for_timeout(500)
    check('vote saved', 'i1' in db['votes'] and pg.evaluate("SB.ideas.find(i=>i.id==='i1').vote_count") == 3)
    pg.screenshot(path='/tmp/t/sb_ideas.png')
    pg.keyboard.press('Escape')
    # logs are off until turned on
    pg.evaluate("SB.log('test_event',{n:1})"); pg.wait_for_timeout(200); pg.evaluate("SB.flush()"); pg.wait_for_timeout(300)
    check('no logs sent while reports are off', len(db['logs']) == 0)
    pg.evaluate("S.settings.reports=true; SB.log('test_event',{n:1,mail:'a@b.com',amount:5}); SB.flush()"); pg.wait_for_timeout(600)
    check('log sent once reports are on', len(db['logs']) == 1 and db['logs'][0]['event'] == 'test_event')
    check('emails scrubbed from logs', 'a@b.com' not in json.dumps(db['logs']))
    # backup round trip (needs the sync key)
    r = pg.evaluate("(async()=>{try{await SB.backupPush();return 'x'}catch(e){return e.message}})()")
    check('backup asks for a sync key first', 'sync' in r.lower())
    pg.evaluate("S.sync={key:'TESTKEYTESTKEYTESTKEYTESTKEY12',rev:0,devices:[],created:Date.now()}")
    pg.evaluate("S.friends.push({id:'f_zz',name:'Zed',email:'',phone:'',pay:{}}); save()")
    r = pg.evaluate("(async()=>{await SB.backupPush();return 'ok'})()")
    check('backup uploaded as ciphertext only', r == 'ok' and db['vaults'] and 'Zed' not in json.dumps(db['vaults']))
    pg.evaluate("S.friends=S.friends.filter(f=>f.name!=='Zed'); S.groups.forEach(g=>g.members=g.members.filter(m=>m.name!=='Zed'))")
    pg.evaluate("(async()=>{await SB.backupPull()})()"); pg.wait_for_timeout(800)
    check('restore brings the data back', pg.evaluate("S.friends.some(f=>f.name==='Zed')"))
    # sign out
    pg.evaluate("SB.signOut()"); pg.wait_for_timeout(300)
    check('signed out', pg.evaluate("SB.user()") is None)
    check('no page errors', not errs); print(errs)
    b.close()
print('%d/%d passed' % (sum(res), len(res))); sys.exit(0 if all(res) else 1)
