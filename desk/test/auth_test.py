"""Heavy authentication: app-lock lockout that survives reloads, erase-after-10, passkey unlock (real WebAuthn with a virtual
authenticator, signature checked), email-code throttles, authenticator-app two-step sign-in, sign out everywhere."""
import json, re, base64, time
from playwright.sync_api import sync_playwright
URL = 'https://fake.supabase.co'; ANON = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.x'
res = []
def check(n, c): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n)
def jwt(sub): return 'h.' + base64.urlsafe_b64encode(json.dumps({'sub': sub}).encode()).decode().rstrip('=') + '.s'
st = {'mfa': False, 'calls': [], 'enrolled': False}
def handler(route, req):
    u = req.url.replace(URL, ''); m = req.method; st['calls'].append(m + ' ' + u)
    body = json.loads(req.post_data) if req.post_data else None
    def ok(j, s=200): route.fulfill(status=s, content_type='application/json', body=json.dumps(j), headers={'access-control-allow-origin': '*'})
    if m == 'OPTIONS': return route.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'})
    if u.startswith('/auth/v1/otp'): return ok({})
    if u.startswith('/auth/v1/verify'): return ok({'access_token': jwt('u1'), 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': 'u1', 'email': 'a@b.com'}}) if body['token'] == '123456' else ok({'msg': 'Token has expired or is invalid'}, 403)
    if u.startswith('/auth/v1/user'): return ok({'id': 'u1', 'factors': [{'id': 'f1', 'factor_type': 'totp', 'status': 'verified'}] if st['mfa'] else []})
    if u == '/auth/v1/factors' and m == 'POST': return ok({'id': 'f1', 'totp': {'qr_code': 'data:image/svg+xml;utf-8,<svg xmlns="http://www.w3.org/2000/svg"/>', 'secret': 'JBSWY3DPEHPK3PXP'}})
    if re.match(r'/auth/v1/factors/f1/challenge', u): return ok({'id': 'ch1'})
    if re.match(r'/auth/v1/factors/f1/verify', u):
        if body['code'] != '654321': return ok({'msg': 'Invalid TOTP code entered'}, 400)
        st['mfa'] = True; return ok({'access_token': jwt('u1'), 'refresh_token': 'r2', 'expires_in': 3600, 'user': {'id': 'u1', 'email': 'a@b.com'}})
    if u.startswith('/auth/v1/factors/f1') and m == 'DELETE': st['mfa'] = False; return ok({})
    if u.startswith('/auth/v1/logout'): return ok({})
    return ok({'message': 'unhandled ' + u}, 404)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}); pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    def cfg(route):
        r = route.fetch(); route.fulfill(response=r, body=re.sub(r"const OWESTAR_SUPABASE = \{[^}]*\};", "const OWESTAR_SUPABASE = { url: '%s', anon: '%s' };" % (URL, ANON), r.text()))
    pg.route('**/config.js', cfg); pg.route(URL + '/**', handler)
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1200)
    try: pg.click('[data-a=startempty]', timeout=2000)
    except Exception: pass
    pg.evaluate("S.settings.notify=S.settings.notify||{};S.settings.notify.asked=true;modal=null;localStorage.removeItem('owestar.lockfail');render()")
    # ---- app lock ----
    pg.evaluate("(async()=>{const salt=b64(crypto.getRandomValues(new Uint8Array(16)));const hash=await pinHash('2468',salt);S.settings.lock={salt,hash,len:4,mins:5};save();lockNow()})()"); pg.wait_for_selector('#lockscr', timeout=3000)
    def type_pin(pin):
        for ch in pin: pg.click(f'#lockscr [data-k="{ch}"]')
        pg.wait_for_timeout(450)
    for i in range(5): type_pin('1111')
    check('5 wrong PINs: locked out with a wait message', 'Too many wrong tries' in pg.inner_text('#lockscr'))
    check('keys are disabled during the wait', pg.evaluate("[...document.querySelectorAll('#lockscr .keys button')].every(b=>b.disabled)"))
    check('the lockout is stored on the device', pg.evaluate("JSON.parse(localStorage.getItem('owestar.lockfail')).n") == 5)
    pg.keyboard.type('2468'); pg.wait_for_timeout(500)
    check('the right PIN is refused while waiting (keyboard too)', pg.evaluate("!!document.getElementById('lockscr')"))
    pg.reload(); pg.wait_for_selector('#lockscr', timeout=4000)
    check('reloading the page does not reset the wait', 'Too many wrong tries' in pg.inner_text('#lockscr'))
    pg.screenshot(path='/tmp/t/auth_lockout.png')
    pg.evaluate("(()=>{const o=JSON.parse(localStorage.getItem('owestar.lockfail'));o.until=Date.now()-1;localStorage.setItem('owestar.lockfail',JSON.stringify(o))})()"); pg.wait_for_timeout(1400)
    type_pin('2468')
    check('after the wait, the right PIN unlocks and clears the count', not pg.evaluate("!!document.getElementById('lockscr')") and pg.evaluate("localStorage.getItem('owestar.lockfail')") is None)
    # ---- erase after 10 ----
    pg.evaluate("S.settings.lock.wipe=true;save();localStorage.setItem('owestar.lockfail',JSON.stringify({n:9,until:0}));lockNow()"); pg.wait_for_selector('#lockscr', timeout=3000)
    type_pin('1111'); pg.wait_for_timeout(1200)
    check('10th wrong PIN erases this device when that is on', pg.evaluate("localStorage.getItem('owestar.app.v1')") is None or pg.evaluate("!(JSON.parse(localStorage.getItem('owestar.app.v1')||'{}').settings||{}).lock"))
    # ---- passkey (virtual authenticator) ----
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1000)
    try: pg.click('[data-a=startempty]', timeout=2000)
    except Exception: pass
    cdp = ctx.new_cdp_session(pg); cdp.send('WebAuthn.enable')
    cdp.send('WebAuthn.addVirtualAuthenticator', {'options': {'protocol': 'ctap2', 'transport': 'internal', 'hasResidentKey': True, 'hasUserVerification': True, 'isUserVerified': True, 'automaticPresenceSimulation': True}})
    pg.evaluate("S.settings.notify=S.settings.notify||{};S.settings.notify.asked=true;modal=null;(async()=>{const salt=b64(crypto.getRandomValues(new Uint8Array(16)));S.settings.lock={salt,hash:await pinHash('2468',salt),len:4,mins:5};save();go({v:'settings'})})()"); pg.wait_for_timeout(800)
    txt = pg.evaluate('document.body.textContent'); check('Settings offers passkey and erase-after-10', 'Passkey' in txt and 'Erase this device after 10 wrong PINs' in txt)
    pg.screenshot(path='/tmp/t/auth_settings.png', full_page=True)
    check('add a passkey', pg.evaluate("wowPasskeyAdd()") is True and pg.evaluate("!!(S.settings.lock.pk&&S.settings.lock.pk.key)"))
    check('passkey check passes for the real key', pg.evaluate("wowPasskeyGet(S.settings.lock.pk)") is True)
    check('a different key is rejected (signature is checked)', pg.evaluate("""(async()=>{const k=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);const spki=wowB64(await crypto.subtle.exportKey('spki',k.publicKey));return await wowPasskeyGet({id:S.settings.lock.pk.id,key:spki})})()""") is False)
    pg.evaluate("lockNow()"); pg.wait_for_timeout(1500)
    check('lock screen offers the passkey and it unlocks on its own', not pg.evaluate("!!document.getElementById('lockscr')"))
    pg.evaluate("S.settings.lock={salt:S.settings.lock.salt,hash:S.settings.lock.hash,len:4,mins:5};save()")
    # ---- Supabase sign-in throttles + two-step ----
    pg.evaluate("localStorage.clear();SB.ses=null;SB.keep()")
    e1 = pg.evaluate("(async()=>{try{await SB.sendCode('a@b.com');await SB.sendCode('a@b.com');return 'no error'}catch(e){return e.message}})()")
    check('asking for a second code within 30 s is blocked', 'Too many tries' in e1)
    pg.evaluate("localStorage.clear()")
    out = pg.evaluate("""(async()=>{let m=[];for(let i=0;i<6;i++){try{await SB.verify('a@b.com','000000')}catch(e){m.push(e.message)}}return m})()""")
    check('after 5 wrong codes the 6th is blocked on the device', len(out) == 6 and 'Too many tries' in out[5] and 'Too many tries' not in out[4])
    pg.evaluate("localStorage.clear()"); st['mfa'] = True
    pg.evaluate("SB.verify('a@b.com','123456')"); pg.wait_for_timeout(800)
    check('account with two-step: signed in only halfway', pg.evaluate("SB.user()") is None and pg.evaluate("SB.pending") == 'f1')
    check('wrong authenticator code is refused', 'invalid' in (pg.evaluate("(async()=>{try{await SB.mfaCode('f1','111111')}catch(e){return e.message}})()") or '').lower())
    pg.evaluate("SB.mfaCode('f1','654321')"); pg.wait_for_timeout(600)
    check('right authenticator code completes sign-in', pg.evaluate("SB.user()&&SB.user().id") == 'u1' and pg.evaluate("SB.pending") == '')
    # set up two-step from Settings
    st['mfa'] = False; pg.evaluate("SB.mfaOn=undefined;go({v:'settings'})"); pg.wait_for_timeout(900)
    check('Settings shows Two-step sign-in and Sign out everywhere', 'Two-step sign-in' in pg.evaluate('document.body.textContent') and 'Sign out everywhere' in pg.evaluate('document.body.textContent'))
    pg.click('[data-k=mfaon]'); pg.wait_for_selector('#sb-mcode', timeout=3000)
    check('setup shows a QR and the key', pg.locator('img[alt*="QR"]').count() == 1 and 'JBSWY3DPEHPK3PXP' in pg.inner_text('body'))
    pg.screenshot(path='/tmp/t/auth_mfa.png')
    pg.fill('#sb-mcode', '654321'); pg.click('[data-k=mfaconfirm]'); pg.wait_for_timeout(800)
    check('two-step turned on', pg.evaluate("SB.mfaOn") == 'f1')
    pg.evaluate("SB.signOutAll()"); pg.wait_for_timeout(400)
    check('sign out everywhere calls global logout and clears the session', any('logout?scope=global' in c for c in st['calls']) and pg.evaluate("SB.user()") is None)
    check('no page errors', not errs)
    b.close()
print(sum(res), '/', len(res)); raise SystemExit(0 if all(res) else 1)
