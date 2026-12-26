"""The phone shell's purchase bridge (desk/web/native_post.js) with a pretend React Native WebView: every customer is their OWN store identity
(their Pro ID), the server hears about store purchases, and Pro ends when the store subscription ends."""
import json, re, time, urllib.request
from playwright.sync_api import sync_playwright
res = []
def check(n, c): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n)
INIT = """window.__REAL_START=true;window.__PLAT='ios';window.__INSETS={top:54,bottom:34,left:0,right:0};window.__NATIVE_PERMS={notifications:'granted'};window.__NATIVE_LS={};
window.__posts=[];window.__fake={};
window.ReactNativeWebView={postMessage:function(s){var o=JSON.parse(s);window.__posts.push(o);var f=window.__fake[o.t];if(o.id&&f){Promise.resolve(f(o)).then(function(v){setTimeout(function(){window.__rpcReply(o.id,v)},5)})}}};"""
def hook(ev):
    r = urllib.request.Request('http://localhost:8787/pro/rc/webhook', data=json.dumps({'event': ev}).encode(), headers={'content-type': 'application/json', 'authorization': 'rcauth_local'}); return json.load(urllib.request.urlopen(r))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--allow-file-access-from-files'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); reqs = []
    pg.on('request', lambda r: reqs.append((r.method, r.url, r.post_data)) if '8787' in r.url else None)
    pg.add_init_script(INIT); pg.goto('file:///home/claude/owestar/out/owestar-native-app.html'); pg.wait_for_timeout(1200)
    pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(800); pg.click('[data-a=startempty]'); pg.evaluate("S.settings.notify.asked=true;S.settings.chatServer='http://localhost:8787';S.sync=Object.assign(S.sync||{},{server:'http://localhost:8787'});modal=null;render()")
    pg.evaluate("void (window.__fake.buy=function(o){return {ok:true,tier:o.plan,until:Date.now()+31536e6}})")
    pg.evaluate("startCheckout('pro')"); pg.wait_for_timeout(900)
    buy = next((m for m in pg.evaluate("window.__posts") if m['t'] == 'buy'), {})
    pid = pg.evaluate("S.pro.id")
    check('the purchase is made as the customer\'s own Pro ID, not one shared identity', re.fullmatch(r'[a-f0-9]{32}', buy.get('pid', '')) and buy['pid'] == pid and buy['plan'] == 'pro')
    check('buying makes the phone Pro, marked as a store purchase', pg.evaluate("isPro()&&S.pro.src==='store'&&S.pro.plan==='pro'"))
    check('the server is told right away (sync) so Pro follows them to other devices', any(m == 'POST' and u.endswith('/pro/rc/sync') and json.loads(d)['id'] == pid for m, u, d in reqs))
    pg.evaluate("void (window.__fake.tier=function(){return {ok:false,tier:'free',configured:true}})")
    pg.evaluate("S.pro.pro=true;S.pro.src='store'"); pg.evaluate("refreshPro()"); pg.wait_for_timeout(1200)
    check('when the store says the subscription ended (and the server agrees), Pro ends', pg.evaluate("!isPro()"))
    hook({'id': 'nb_' + pid[:8], 'type': 'INITIAL_PURCHASE', 'app_user_id': pid, 'original_app_user_id': pid, 'aliases': [pid], 'product_id': 'owestar_max_yearly', 'entitlement_ids': ['max'], 'period_type': 'NORMAL', 'store': 'APP_STORE', 'event_timestamp_ms': int(time.time() * 1000), 'expiration_at_ms': int(time.time() * 1000) + 31536000000})
    pg.evaluate("refreshPro()"); pg.wait_for_timeout(1500)
    check('a purchase made on another device (server knows it) unlocks this phone as Max', pg.evaluate("isPro()&&isMax()&&S.pro.src==='server'"))
    pg.evaluate("void (window.__fake.tier=function(){return {ok:false,tier:'free',configured:false}})")
    pg.evaluate("S.pro={id:S.pro.id,pro:true,plan:'pro',status:'active',src:'store',until:Date.now()+1e10}"); pg.evaluate("refreshPro()"); pg.wait_for_timeout(1000)
    check('while the store is not set up (test builds), Pro is never taken away', pg.evaluate("isPro()"))
    pg.evaluate("void (window.__fake.restore=function(o){return {ok:true,tier:'pro',until:Date.now()+1e10}})"); pg.evaluate("S.pro={id:S.pro.id};save()")
    pg.evaluate("healthClick('qolrestore')"); pg.wait_for_timeout(900)
    rs = next((m for m in pg.evaluate("window.__posts") if m['t'] == 'restore'), {})
    check('Restore purchases signs in as the same Pro ID and unlocks', rs.get('pid') == pid and pg.evaluate("isPro()"))
    check('no page errors', not errs)
    b.close()
print(f'\n{sum(res)}/{len(res)} passed'); raise SystemExit(0 if all(res) else 1)
