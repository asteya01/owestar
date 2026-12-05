"""Continue with Google / Apple: sign up on one device, sign in on another, cancel, expiry, one-time keys."""
import asyncio, json, urllib.request, urllib.parse, secrets
from playwright.async_api import async_playwright
R=[]; SRV='http://localhost:8787'
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
class NoRedir(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*a): return None
op=urllib.request.build_opener(NoRedir)
def get(u):
    try: r=op.open(u); return r.status, r.headers, r.read().decode()
    except urllib.error.HTTPError as e: return e.code, e.headers, e.read().decode()
def browser_signs_in(start_url, sub, cancel=False):
    s,h,_=get(start_url); loc=h.get('location','')
    state=dict(urllib.parse.parse_qsl(urllib.parse.urlparse(start_url).query))['state']
    q=urllib.parse.urlencode({'state':state,'error':'access_denied'} if cancel else {'state':state,'code':sub+':'+secrets.token_hex(4)})
    s2,_,body=get(SRV+'/auth/google/callback?'+q); return s, loc, s2, body
async def device(b):
    A=await b.new_page(viewport={'width':1280,'height':860}); errs=[]; A.on('pageerror',lambda e:errs.append(str(e)))
    await A.add_init_script("window.__opened=[]; window.open=function(u){window.__opened.push(u); return {}};")
    await A.goto('http://localhost:8765/index.html'); await A.evaluate("localStorage.clear()")
    await A.add_init_script("try{const s=JSON.parse(localStorage.getItem('owestar.app.v1')||'null');}catch(e){}")
    await A.reload(); await A.wait_for_timeout(500)
    await A.evaluate("S.settings.chatServer='http://localhost:8787';S.settings.notify.asked=true;save();render()")
    return A, errs
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None))); sub='g'+secrets.token_hex(6)
    A,ea=await device(b)
    ok(await A.locator('.welcome [data-a=social][data-p=google]').count()==1 and await A.locator('.welcome [data-a=social][data-p=apple]').count()==1,'the welcome screen offers Continue with Apple and Google')
    await A.screenshot(path='/tmp/t/soc-welcome.png')
    await A.click('.welcome [data-a=social][data-p=google]'); await A.wait_for_timeout(300)
    u=(await A.evaluate("window.__opened"))[0]; ok(u.startswith(SRV+'/auth/google/start?state='),'tapping it opens Google sign-in in the browser')
    ok('Continue in your browser' in await A.text_content('.modal'),'the app waits while you sign in'); await A.screenshot(path='/tmp/t/soc-wait.png')
    s,loc,s2,body=browser_signs_in(u, sub)
    ok(s==302 and loc.startswith('https://accounts.google.com/o/oauth2/v2/auth?') and 'client_id=gid' in loc and 'redirect_uri=http%3A%2F%2Flocalhost%3A8787%2Fauth%2Fgoogle%2Fcallback' in loc,'the server sends the browser to Google with the right app and return address')
    ok(s2==200 and 'Welcome to Owestar' in body,'after Google, the browser says you can go back')
    await A.wait_for_timeout(3500)
    keyA=await A.evaluate("S.sync && S.sync.key"); ok(keyA and len(keyA)==32 and await A.evaluate("route.v")=='home','device A is signed up and in the app')
    ok(await A.evaluate("(S.sync.linked||[]).includes('google')"),'the account remembers it uses Google')
    await A.evaluate("S.groups.length||0"); nA=await A.evaluate("S.groups.length")
    await A.evaluate("go({v:'settings'})"); await A.wait_for_timeout(400); ok('Signed in with Google' in await A.text_content('.body'),'Settings shows Signed in with Google'); await A.screenshot(path='/tmp/t/soc-settings.png')
    # second device: same Google account brings the same groups
    B,eb=await device(b)
    await B.click('.welcome [data-a=social][data-p=google]'); await B.wait_for_timeout(300)
    u=(await B.evaluate("window.__opened"))[0]; browser_signs_in(u, sub); await B.wait_for_timeout(4500)
    ok(await B.evaluate("S.sync && S.sync.key")==keyA,'Continue with Google on a new device signs in to the same account')
    ok(await B.evaluate("S.groups.length")==nA,f'and brings the same groups ({nA})')
    # replay: the key is handed out only once
    st=dict(urllib.parse.parse_qsl(urllib.parse.urlparse(u).query))['state']
    r=json.loads(urllib.request.urlopen(SRV+'/auth/result?state='+st).read()); ok(r.get('status')=='taken' and 'key' not in r,'the account key is handed out once, never again for that sign-in')
    # cancel
    C,ec=await device(b); await C.click('.welcome [data-a=social][data-p=google]'); await C.wait_for_timeout(300)
    u=(await C.evaluate("window.__opened"))[0]; browser_signs_in(u, sub, cancel=True); await C.wait_for_timeout(2500)
    ok('cancelled' in await C.text_content('.modal') and not await C.evaluate("S.sync && S.sync.key"),'cancelling at Google changes nothing and says so')
    # forged / bad requests
    s,_,_=get(SRV+'/auth/google/start?state=nothex'); ok(s==400,'a malformed sign-in link is refused')
    s,h,_=get(SRV+'/auth/apple/start?state='+secrets.token_hex(16)); ok(s==302 and h.get('location','').startswith('https://appleid.apple.com/auth/authorize?') and 'response_mode=form_post' in h.get('location',''),'Continue with Apple goes to Apple, which posts the answer back')
    q=urllib.request.Request(SRV+'/auth/claim',data=json.dumps({'state':secrets.token_hex(16),'key':'A'*32}).encode(),headers={'content-type':'application/json'},method='POST')
    try: urllib.request.urlopen(q); ok(False,'claim without sign-in refused')
    except urllib.error.HTTPError as e: ok(e.code==409,'nobody can attach a key without signing in first')
    ok(not ea and not eb and not ec,'no page errors '+str(ea+eb+ec))
    await b.close()
  print(f'{sum(R)}/{len(R)} passed')
asyncio.run(main())
