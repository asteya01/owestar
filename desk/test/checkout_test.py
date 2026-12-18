"""In-app checkout (no redirect) with a stand-in for Stripe's card form, plus the Permissions section."""
import asyncio, json, time, hmac, hashlib, urllib.request, secrets
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
def hook(ev):
    body=json.dumps(ev).encode(); t=int(time.time()); sig=hmac.new(b'whsec_local', f'{t}.'.encode()+body, hashlib.sha256).hexdigest()
    r=urllib.request.Request('http://localhost:8787/pro/webhook', data=body, headers={'content-type':'application/json','stripe-signature':f't={t},v1={sig}'}, method='POST')
    return json.loads(urllib.request.urlopen(r).read())
FAKE="""window.Stripe=function(pk){window.__pk=pk;return{elements:function(o){window.__cs=o.clientSecret;return{create:function(){return{mount:function(s){document.querySelector(s).innerHTML='<input id="fake-card" placeholder="Card number">'}}},submit:async function(){return{}}}},
 confirmPayment:async function(a){window.__confirm='payment';return window.__decline?{error:{message:'Your card was declined.'}}:{paymentIntent:{status:'succeeded'}}},confirmSetup:async function(a){window.__confirm='setup';return window.__decline?{error:{message:'Your card was declined.'}}:{setupIntent:{status:'succeeded'}}}}}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
    A=await b.new_page(viewport={'width':1280,'height':860}); errs=[]; A.on('pageerror',lambda e:errs.append(str(e)))
    await A.route('https://js.stripe.com/v3/', lambda r: r.fulfill(status=200, content_type='application/javascript', body=FAKE))
    await A.add_init_script("window.__opened=[]; window.open=function(u){window.__opened.push(u); return {}};")
    await A.goto('http://localhost:8765/index.html'); await A.evaluate("localStorage.clear()"); await A.reload(); await A.click('[data-a=startempty]')
    await A.evaluate("S.settings.notify.asked=true;S.settings.chatServer='http://localhost:8787';save();modal=null;go({v:'pro'})"); await A.wait_for_timeout(500)
    await A.click('[data-a=probuy]'); await A.wait_for_selector('#ckover', timeout=8000)
    ok(await A.locator('#fake-card').count()==1,'the card form opens inside Owestar')
    ok(await A.evaluate("window.__opened.length")==0,'no new tab or redirect was opened')
    ok(await A.evaluate("window.__pk")=='pk_test_local' and 'secret' in (await A.evaluate("window.__cs")),'it uses the public key and the subscription secret from the server')
    ok('7 days free' in await A.inner_text('#ckover') or '7-day' in await A.inner_text('#ckover'),'the trial is explained before paying')
    await A.screenshot(path='/tmp/t/ck-open.png')
    await A.evaluate("window.__decline=true"); await A.click('#ck-pay'); await A.wait_for_timeout(400)
    ok(await A.locator('#ck-err').is_visible() and 'declined' in await A.inner_text('#ck-err'),'a declined card shows a clear message and stays open')
    await A.evaluate("window.__decline=false")
    acct=await A.evaluate("S.pro.id")
    await A.click('#ck-pay'); await A.wait_for_timeout(600)
    hook({'id':'evt_ck_'+secrets.token_hex(4),'type':'customer.subscription.updated','data':{'object':{'id':'sub_test_1','customer':'cus_test_1','status':'trialing','trial_end':int(time.time())+7*86400,'metadata':{'acct':acct},'items':{'data':[{'price':{'id':'price_pro'}}]}}}})
    for _ in range(40):
        if await A.evaluate("isPro()"): break
        await A.wait_for_timeout(500)
    ok(await A.evaluate("window.__confirm")in('setup','payment'),'the card was confirmed through Stripe')
    ok(await A.evaluate("isPro()"),'the plan unlocks right after the webhook, no page change')
    ok(await A.locator('#ckover').count()==0,'the checkout closes itself')
    # closing without paying
    B=await b.new_page(viewport={'width':1280,'height':860})
    await B.route('https://js.stripe.com/v3/', lambda r: r.fulfill(status=200, content_type='application/javascript', body=FAKE))
    await B.goto('http://localhost:8765/index.html'); await B.evaluate("localStorage.clear()"); await B.reload(); await B.click('[data-a=startempty]')
    await B.evaluate("S.settings.notify.asked=true;S.settings.chatServer='http://localhost:8787';save();modal=null;go({v:'pro'})"); await B.wait_for_timeout(400)
    await B.click('[data-a=probuy]'); await B.wait_for_selector('#ckover'); await B.click('#ck-x'); await B.wait_for_timeout(300)
    ok(await B.locator('#ckover').count()==0 and not await B.evaluate("isPro()"),'closing the form leaves the plan unchanged')
    # blocked card script falls back to the hosted page
    C=await b.new_page(viewport={'width':1280,'height':860})
    await C.route('https://js.stripe.com/v3/', lambda r: r.abort())
    await C.add_init_script("window.__ALLOW_HOSTED=true; window.__opened=[]; window.open=function(u){window.__opened.push(u); return {}};")
    await C.goto('http://localhost:8765/index.html'); await C.evaluate("localStorage.clear()"); await C.reload(); await C.click('[data-a=startempty]')
    await C.evaluate("S.settings.notify.asked=true;S.settings.chatServer='http://localhost:8787';save();modal=null;go({v:'pro'})"); await C.wait_for_timeout(400)
    await C.click('[data-a=probuy]'); await C.wait_for_timeout(2500)
    ok(await C.evaluate("window.__opened.length")==1,'if the card form cannot load, the hosted Stripe page is the fallback')
    # permissions section
    await A.evaluate("go({v:'settings'})"); await A.wait_for_timeout(800)
    t=await A.text_content('body')
    ok('Permissions' in t and 'Camera' in t and 'Notifications' in t and 'never sells or shares' in t,'Settings has a Permissions section with plain reasons')
    ok(await A.evaluate("typeof PERMS!=='undefined' && PERMS.permissions.camera.why.length>40"),'the wording comes from the editable permissions file')
    await A.screenshot(path='/tmp/t/ck-perms.png', full_page=False)
    ok(not errs,'no page errors '+str(errs))
    print(f'{sum(R)}/{len(R)} passed'); await b.close()
asyncio.run(main())
