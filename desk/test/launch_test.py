"""Launch checks: lost-phone restore, shared groups by link, two people editing, offline add and sync, account deletion."""
import asyncio, json, os, urllib.request
from playwright.async_api import async_playwright
SRV='http://localhost:8787'; R=[]
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
EXP="(d,a)=>{const g=S.groups[0];g.expenses.push({id:uid(),desc:d,amount:a,payers:{[me(g)]:a},type:'equal',values:Object.fromEntries(g.members.map(m=>[m.id,1])),date:Date.now(),cat:'general'});save();}"
async def device(b, name, ctxopts=None):
    ctx=await b.new_context(viewport={'width':1280,'height':860}, **(ctxopts or {})); P=await ctx.new_page(); errs=[]
    P.on('pageerror',lambda e:errs.append(name+': '+str(e)))
    await P.add_init_script("window.open=function(u){(window.__opened=window.__opened||[]).push(u);return {}}")
    await P.goto('http://localhost:8765/index.html'); await P.evaluate("localStorage.clear()"); await P.reload()
    return ctx,P,errs
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None))
    ca,A,ea=await device(b,'alice'); cb,B,eb=await device(b,'bob'); cc,C,ec=await device(b,'new-phone')
    await A.click('[data-a=startempty]')
    await A.evaluate(f"S.settings.notify.asked=true;S.settings.chatServer='{SRV}';S.me={{name:'Alice',upd:Date.now()}};save();modal=null;render()")
    await A.evaluate(f"({EXP})('Dinner',9000)")
    # 1. lost phone: sign in on a brand new device with the saved account key
    await A.evaluate(f"startLink('{SRV}')"); await A.wait_for_timeout(2500)
    key=await A.evaluate("S.sync.key"); ok(key and len(key)==32,'an account key exists to save')
    await A.evaluate("SY.dirty=true;runSync()"); await A.wait_for_timeout(1800)
    err=await C.evaluate(f"joinWithCode('{key}', '{SRV}')"); await C.wait_for_timeout(2500)
    ok(not err and await C.evaluate("S.groups.length")>=1 and await C.evaluate("S.groups[0].expenses.some(e=>e.desc==='Dinner')"),f'a new phone restores every group with just the account key {err or ""}')
    # 2. shared group by link
    await A.evaluate("gsStart(S.groups[0])"); await A.wait_for_timeout(2500)
    link=await A.evaluate("gsLink(S.groups[0])"); ok('/join#' in link and await A.evaluate("!!S.groups[0].share"),'Invite makes a join link')
    ok(await A.evaluate("document.querySelector('#gs-link') && document.querySelector('.lqr svg') !== null"),'the invite shows the link and a QR code')
    await B.evaluate(f"S.settings.notify.asked=true;S.me={{name:'Bob',upd:Date.now()}};save()")
    await B.evaluate("go('home')") ; await B.click('[data-a=startempty]') if await B.query_selector('[data-a=startempty]') else None
    await B.evaluate(f"joinInvite({json.dumps(link)})"); await B.wait_for_timeout(2500)
    ok(await B.evaluate("!!document.querySelector('[data-a=gsjoin]')"),'opening the invite asks "which one is you?" (no account needed)')
    await B.evaluate("S.me={name:'Bob',upd:Date.now()}"); await B.evaluate("document.getElementById('gs-name').value='Bob'"); await B.evaluate("gsJoinNow('')"); await B.wait_for_timeout(2500)
    ok(await B.evaluate("S.groups.some(g=>g.share)") and await B.evaluate("S.groups[0].expenses.some(e=>e.desc==='Dinner')"),'Bob joins and sees the existing expenses')
    ok(await B.evaluate("const g=S.groups[0];name(g,me(g))")=='Bob' and await A.evaluate("const g=S.groups[0];name(g,me(g))")=='Alice','each person is "you" in their own app')
    await A.evaluate("gsPollAll(false)"); await A.wait_for_timeout(2000)
    ok(await A.evaluate("S.groups[0].members.some(m=>m.name==='Bob')"),'Alice sees Bob join')
    # edits from both sides at once
    await A.evaluate(f"({EXP})('Alice taxi',1800)"); await B.evaluate(f"({EXP})('Bob coffee',700)"); await A.wait_for_timeout(2500)
    await A.evaluate("gsPollAll(false)"); await B.evaluate("gsPollAll(false)"); await A.wait_for_timeout(2500); await A.evaluate("gsPollAll(false)"); await B.evaluate("gsPollAll(false)"); await A.wait_for_timeout(1500)
    both=lambda P: P.evaluate("['Alice taxi','Bob coffee','Dinner'].every(d=>S.groups[0].expenses.some(e=>e.desc===d))")
    ok(await both(A) and await both(B),'edits made by two people at once both survive')
    # 3. offline add, then back online
    await cb.set_offline(True); await B.wait_for_timeout(500)
    await B.evaluate(f"({EXP})('Bob offline snack',450)"); await B.wait_for_timeout(2500)
    ok(not await A.evaluate("S.groups[0].expenses.some(e=>e.desc==='Bob offline snack')"),'an expense added offline stays on this phone for now')
    await cb.set_offline(False); await B.wait_for_timeout(500); await B.evaluate("window.dispatchEvent(new Event('online'))"); await B.wait_for_timeout(3500)
    await A.evaluate("gsPollAll(false)"); await A.wait_for_timeout(2500)
    ok(await A.evaluate("S.groups[0].expenses.some(e=>e.desc==='Bob offline snack')"),'when the phone is back online the offline expense syncs to everyone')
    # deletion travels
    await A.evaluate("const g=S.groups[0];const e=g.expenses.find(x=>x.desc==='Alice taxi');g.expenses=g.expenses.filter(x=>x!==e);save()"); await A.wait_for_timeout(2500)
    await B.evaluate("gsPollAll(false)"); await B.wait_for_timeout(2000)
    ok(not await B.evaluate("S.groups[0].expenses.some(e=>e.desc==='Alice taxi')"),'a deleted expense disappears for everyone')
    # 4. activity message
    await B.evaluate("window.__says=[];const _s=say;say=function(m){window.__says.push(String(m));return _s.apply(this,arguments)}")
    await A.evaluate(f"({EXP})('Alice tickets',5000)"); await A.wait_for_timeout(2500)
    await B.evaluate("gsPollAll(false)"); await B.wait_for_timeout(2500)
    ok(await B.evaluate("window.__says.some(s=>s.includes('Alice tickets'))"),'Bob gets a heads-up when Alice adds an expense')
    # 5. stop sharing
    await A.evaluate("GS.invite=S.groups[0].id;document.querySelector('[data-a=gsstop]')?null:null"); 
    # 6. delete account: vault erased on the server, device wiped
    vid=await A.evaluate("vault().then(v=>v.id)")
    await A.evaluate("modal=null;render();ACC.typed='DELETE';accDelete()"); await A.wait_for_timeout(4000)
    r=json.loads(urllib.request.urlopen(f"{SRV}/v/{vid}?rev=0").read()); ok(r.get('rev')==0,'delete account erases the synced data on the server')
    ok(await A.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('owestar.app')).length")==0 or await A.evaluate("(S.groups||[]).length")==0,'delete account wipes this device')
    errs=ea+eb+ec; ok(not errs,'no page errors '+str(errs[:2]))
    await b.close()
  print(f"{sum(R)}/{len(R)} passed")
asyncio.run(main())
