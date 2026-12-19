"""Owestar chat over Supabase: two devices, a pretend Supabase (REST + Phoenix realtime), live delivery, polling fallback,
slow mode, sign-in required, and only ciphertext stored."""
import json, re, base64
from playwright.sync_api import sync_playwright
URL = 'https://fake.supabase.co'; ANON = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.x'
db = {'msgs': [], 'members': set(), 'n': 0, 'slow': False, 'calls': [], 'pages': {}}
def jwt(sub): return 'h.' + base64.urlsafe_b64encode(json.dumps({'sub': sub}).encode()).decode().rstrip('=') + '.s'
FAKE_RT = """
(() => {
  const Real = window.WebSocket; window.__rt = { socks: [], down: false, joined: 0, sent: [] };
  class Fake {
    constructor(url) { this.url = url; this.readyState = 0; window.__rt.socks.push(this);
      setTimeout(() => { if (window.__rt.down) { this.readyState = 3; this.onclose && this.onclose({}); return; } this.readyState = 1; this.onopen && this.onopen({}); }, 20); }
    send(d) { const m = JSON.parse(d); window.__rt.sent.push(m); if (m.event === 'phx_join') { window.__rt.joined++; this._reply(m); } }
    _reply(m) { setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify({ topic: m.topic, event: 'phx_reply', payload: { status: 'ok', response: {} }, ref: m.ref }) }), 10); }
    close() { this.readyState = 3; this.onclose && this.onclose({}); }
  }
  window.WebSocket = new Proxy(Real, { construct(T, a) { return /realtime/.test(String(a[0])) ? new Fake(a[0]) : new T(...a); } });
  window.__rtPush = (msg) => window.__rt.socks.forEach(s => s.readyState === 1 && s.onmessage && s.onmessage({ data: JSON.stringify(msg) }));
  window.__rtDrop = () => { window.__rt.down = true; window.__rt.socks.forEach(s => s.close()); };
})();
"""
def handler_for(who):
    def handler(route, req):
        u = req.url.replace(URL, ''); m = req.method
        def ok(j, s=200): route.fulfill(status=s, content_type='application/json', body=json.dumps(j), headers={'access-control-allow-origin': '*'})
        if m == 'OPTIONS': return route.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'})
        db['calls'].append(m + ' ' + u.split('?')[0])
        if u.startswith('/rest/v1/rpc/join_room'): db['members'].add(who); return ok(None, 204) if False else route.fulfill(status=204, headers={'access-control-allow-origin': '*'})
        if u.startswith('/rest/v1/chat_messages'):
            if m == 'GET':
                since = int(re.search(r'ts=gt\.(\d+)', u).group(1)); room = re.search(r'room=eq\.(\w+)', u).group(1)
                return ok([x for x in db['msgs'] if x['room'] == room and x['ts'] > since][:200])
            if m == 'POST':
                if db['slow']: return ok({'message': 'slow mode', 'code': 'P0001'}, 400)
                b = json.loads(req.post_data)
                if any(x['id'] == b['id'] for x in db['msgs']): return ok({'message': 'duplicate key'}, 409)
                db['n'] += 1; row = {**b, 'ts': 1000000 + db['n'] * 10, 'user_id': who}; db['msgs'].append(row)
                for other, pg in db['pages'].items():   # realtime: tell everyone else
                    if other != who and not pg.evaluate('window.__rt.down'): pg.evaluate('r => window.__rtPush({topic:window.__rt.socks[0].topic||"t",event:"postgres_changes",payload:{data:{type:"INSERT",record:r}}})', row)
                return ok([row], 201)
        return ok({'message': 'unhandled ' + u}, 404)
    return handler
res = []
def check(n, c): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n)
def boot(b, who):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}); pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script(FAKE_RT)
    def cfg(route):
        r = route.fetch(); route.fulfill(response=r, body=re.sub(r"const OWESTAR_SUPABASE = \{[^}]*\};", "const OWESTAR_SUPABASE = { url: '%s', anon: '%s' };" % (URL, ANON), r.text()))
    pg.route('**/config.js', cfg); pg.route(URL + '/**', handler_for(who))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1200)
    try: pg.click('[data-a=startempty]', timeout=2000)
    except Exception: pass
    pg.evaluate("S.settings.notify=S.settings.notify||{};S.settings.notify.asked=true;S.settings.chatServer='https://classic.example';modal=null;render()")
    db['pages'][who] = pg
    return pg, errs
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    A, ea = boot(b, 'uA'); B, eb = boot(b, 'uB')
    # signed out: a cloud chat can't connect, and nothing crashes
    r = A.evaluate("(async()=>{const c=await newChat({name:'Lonely',server:SBCHAT,kind:'group'});await new Promise(r=>setTimeout(r,400));return CONN[c.id]&&CONN[c.id].state})()")
    check('signed out: cloud chat stays closed (no crash)', r in ('closed', 'error', None))
    A.evaluate("S.chats=[]");
    for pg, who in ((A, 'uA'), (B, 'uB')):
        pg.evaluate("SB.take({access_token:'%s',refresh_token:'r',expires_in:3600,user:{id:'%s',email:'%s@x.com'}})" % (jwt(who), who, who))
    check('signed in on both', A.evaluate("!!SB.user()") and B.evaluate("!!SB.user()"))
    cid = A.evaluate("(async()=>{const c=await newChat({name:'Trip',kind:'group'});return c.id})()")
    check('new chats default to Owestar Cloud when signed in', A.evaluate("S.chats[0].server") == 'sbchat://cloud')
    inv = A.evaluate("inviteFor(S.chats[0]).app")
    B.evaluate("(async t=>{await joinInvite(t)})(%s)" % json.dumps(inv)); A.wait_for_timeout(1200); B.wait_for_timeout(500)
    check('friend joins from the invite link and connects', B.evaluate("S.chats[0].server") == 'sbchat://cloud' and B.evaluate("CONN[S.chats[0].id].state") == 'open')
    check('realtime channel joined on both', A.evaluate("__rt.joined") >= 1 and B.evaluate("__rt.joined") >= 1)
    # live delivery
    A.evaluate("sendChat(S.chats[0],{k:'text',text:'hi from A'})"); B.wait_for_timeout(900)
    check('A -> B arrives live', B.evaluate("S.chats[0].msgs.some(m=>m.p.text==='hi from A')"))
    check('A sees its own message as sent', A.evaluate("S.chats[0].msgs.find(m=>m.p.text==='hi from A').state") == 'sent')
    B.evaluate("sendChat(S.chats[0],{k:'text',text:'hello back'})"); A.wait_for_timeout(900)
    check('B -> A arrives live', A.evaluate("S.chats[0].msgs.some(m=>m.p.text==='hello back')"))
    check('no duplicates', A.evaluate("S.chats[0].msgs.filter(m=>m.p.text==='hello back').length") == 1 and B.evaluate("S.chats[0].msgs.filter(m=>m.p.text==='hi from A').length") == 1)
    check('database holds only ciphertext', 'hi from A' not in json.dumps(db['msgs']) and all('iv' in x and 'c' in x for x in db['msgs']))
    # typing + presence ride realtime broadcast
    B.evaluate("sendTyping(S.chats[0])"); B.wait_for_timeout(200)
    sent = B.evaluate("__rt.sent.filter(m=>m.event==='broadcast').map(m=>m.payload.event)")
    check('typing is sent as a broadcast (never stored)', 'typing' in sent)
    A.evaluate("__rtPush({topic:'t',event:'broadcast',payload:{event:'typing',payload:{dev:'devB'}}})"); A.wait_for_timeout(200)
    check('typing from a friend shows up', A.evaluate("!!(CONN[S.chats[0].id].typing||{}).devB"))
    A.evaluate("__rtPush({topic:'t',event:'presence_state',payload:{devB:{},devA:{}}})"); A.wait_for_timeout(200)
    check('online list comes from presence', A.evaluate("CONN[S.chats[0].id].online.length") == 2)
    # slow mode
    db['slow'] = True; A.evaluate("sendChat(S.chats[0],{k:'text',text:'spam'})"); A.wait_for_timeout(600)
    check('slow mode keeps the message queued, no crash', A.evaluate("S.chats[0].outbox.some(x=>true)") and not ea)
    db['slow'] = False; A.wait_for_timeout(4500)
    check('queued message goes out after slow mode', B.evaluate("S.chats[0].msgs.some(m=>m.p.text==='spam')") or A.evaluate("S.chats[0].msgs.find(m=>m.p.text==='spam').state") == 'sent')
    # realtime drops: polling takes over
    A.evaluate("__rtDrop()"); B.evaluate("__rtDrop()"); A.wait_for_timeout(300)
    A.evaluate("sendChat(S.chats[0],{k:'text',text:'while offline realtime'})"); B.wait_for_timeout(4500)
    check('realtime down: polling still delivers', B.evaluate("S.chats[0].msgs.some(m=>m.p.text==='while offline realtime')"))
    check('no page errors on either device', not ea and not eb)
    A.screenshot(path='/tmp/t/sbchat_a.png'); b.close()
print(sum(res), '/', len(res)); raise SystemExit(0 if all(res) else 1)
