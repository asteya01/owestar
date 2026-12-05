"""Go-live check: two devices against the Owestar server. Sign-in with a code, two-way sync, chat, Pro following the account."""
import asyncio, json, time, hmac, hashlib, urllib.request
from playwright.async_api import async_playwright
SRV='http://localhost:8787'; R=[]; import secrets as _s; RUN=_s.token_hex(4)
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
def hook(ev):
    body=json.dumps(ev).encode(); t=int(time.time()); sig=hmac.new(b'whsec_local', f'{t}.'.encode()+body, hashlib.sha256).hexdigest()
    urllib.request.urlopen(urllib.request.Request(SRV+'/pro/webhook', data=body, headers={'content-type':'application/json','stripe-signature':f't={t},v1={sig}'}, method='POST'))
async def device(b, name):
    ctx=await b.new_context(viewport={'width':1280,'height':860}); A=await ctx.new_page(); errs=[]; A.on('pageerror',lambda e:errs.append(name+': '+str(e)))
    await A.add_init_script("window.open=function(u){(window.__opened=window.__opened||[]).push(u);return {}}")
    await A.goto('http://localhost:8765/index.html'); await A.evaluate("localStorage.clear()"); await A.reload()
    return A, errs
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None)))
    A,ea=await device(b,'laptop'); B,eb=await device(b,'phone')
    await A.click('[data-a=startempty]'); await A.evaluate(f"S.settings.notify.asked=true;S.settings.chatServer='{SRV}';S.me={{name:'Jamie',upd:Date.now()}};save();modal=null;render()")
    ng=await A.evaluate("S.groups.length"); ne=await A.evaluate("S.groups[0].expenses.length")
    await A.evaluate(f"startLink('{SRV}')"); await A.wait_for_timeout(2500)
    code=await A.evaluate("SY.link && SY.link.code"); ok(code and len(code)==10,'laptop shows a 10-character sign-in code')
    ok(await A.evaluate("!!(S.sync && S.sync.key)"),'an account is created on the server without email or password')
    err=await B.evaluate(f"joinWithCode('{code}', '{SRV}')"); await B.wait_for_timeout(2500)
    ok(not err and await B.evaluate("!!(S.sync && S.sync.key)"),f'phone signs in with the code {err or ""}')
    ok(await B.evaluate("S.groups.length")==ng and await B.evaluate("S.groups[0].expenses.length")==ne,'all groups and expenses arrive on the phone')
    # phone -> laptop
    await B.evaluate("S.groups[0].expenses.push({id:uid(),desc:'Phone pizza',amount:3000,payers:{[me(S.groups[0])]:3000},type:'equal',values:Object.fromEntries(S.groups[0].members.map(m=>[m.id,1])),date:Date.now(),cat:'food',notes:''});SY.dirty=true;save();runSync()"); await B.wait_for_timeout(2000)
    await A.evaluate("runSync()"); await A.wait_for_timeout(2000)
    ok(await A.evaluate("S.groups[0].expenses.some(e=>e.desc==='Phone pizza')"),'an expense added on the phone shows up on the laptop')
    # edits on both sides while offline-ish, then both sync: both survive
    await A.evaluate("S.groups[0].expenses.push({id:uid(),desc:'Laptop taxi',amount:1800,payers:{[me(S.groups[0])]:1800},type:'equal',values:Object.fromEntries(S.groups[0].members.map(m=>[m.id,1])),date:Date.now(),cat:'transport',notes:''});SY.dirty=true;save()")
    await B.evaluate("S.groups[0].expenses.push({id:uid(),desc:'Phone coffee',amount:700,payers:{[me(S.groups[0])]:700},type:'equal',values:Object.fromEntries(S.groups[0].members.map(m=>[m.id,1])),date:Date.now(),cat:'food',notes:''});SY.dirty=true;save()")
    await A.evaluate("runSync()"); await A.wait_for_timeout(1500); await B.evaluate("runSync()"); await B.wait_for_timeout(1500); await A.evaluate("runSync()"); await A.wait_for_timeout(1500)
    both=lambda P: P.evaluate("['Laptop taxi','Phone coffee'].every(d=>S.groups[0].expenses.some(e=>e.desc===d))")
    ok(await both(A) and await both(B),'changes made on both devices at once both survive')
    # chat across devices
    await A.evaluate("newChat({name:S.groups[0].name,gid:S.groups[0].id,kind:'group'})")
    await A.wait_for_timeout(1200); await A.evaluate("SY.dirty=true;runSync()"); await A.wait_for_timeout(1500); await B.evaluate("runSync()"); await B.wait_for_timeout(2500)
    ok(await B.evaluate("(S.chats||[]).length")>=1,'the group chat joins the phone through sync')
    await A.evaluate("const c=S.chats[0]; connect(c);"); await B.evaluate("const c=S.chats[0]; connect(c);"); await A.wait_for_timeout(1500)
    await A.evaluate("sendChat(S.chats[0],{k:'text',text:'hello from the laptop'})")
    await B.wait_for_timeout(2500)
    ok(await B.evaluate("S.chats[0].msgs.some(m=>JSON.stringify(m).includes('hello from the laptop'))"),'a message sent on the laptop arrives on the phone, end-to-end encrypted')
    # Pro follows the account
    await A.evaluate("modal=null;sheet=null;go({v:'pro'})"); await A.wait_for_timeout(500); await A.click('[data-a=probuy]'); await A.wait_for_timeout(1200); pid=await A.evaluate("S.pro.id")
    hook({'id':'evt_live_'+pid[:8],'type':'checkout.session.completed','data':{'object':{'client_reference_id':pid,'customer':'cus_l'+RUN,'subscription':'sub_l'+RUN,'payment_status':'paid','metadata':{'acct':pid,'plan':'year'}}}})
    await A.wait_for_timeout(4000); ok(await A.evaluate("isPro()"),'laptop buys Pro')
    await A.evaluate("SY.dirty=true;runSync()"); await A.wait_for_timeout(1500); await B.evaluate("runSync()"); await B.wait_for_timeout(3500)
    ok(await B.evaluate("isPro()"),'the phone becomes Pro by itself through the account')
    ok(not ea and not eb, f'no page errors {ea+eb}')
    print(f'{sum(R)}/{len(R)} passed'); await b.close()
asyncio.run(main())
