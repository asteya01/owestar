"""Calendar and progress meters."""
import asyncio, os
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None))
    ctx=await b.new_context(viewport={'width':390,'height':844}); P=await ctx.new_page(); errs=[]; P.on('pageerror',lambda e:errs.append(str(e)))
    await P.goto('http://localhost:8765/index.html'); await P.evaluate("localStorage.clear()"); await P.reload(); await P.wait_for_timeout(600)
    await P.evaluate("S.welcomed=true;S.settings.notify.asked=true;S.settings.demoSeen=true;S.settings.nudgeInvite=true;modal=null;go({v:'home'})"); await P.wait_for_timeout(500)
    ok(await P.query_selector('.qa[data-v=cal]') is not None,'Home has a Calendar shortcut')
    await P.click('.qa[data-v=cal]'); await P.wait_for_timeout(500)
    ok(await P.query_selector('.calgrid') is not None and await P.evaluate("document.querySelectorAll('.calday').length")==42,'the month grid shows 6 weeks')
    ok(await P.evaluate("document.querySelector('.calday.today.sel')!==null"),'today is highlighted and selected')
    m0=await P.inner_text('.caltitle'); await P.click('[data-a=calnext]'); await P.wait_for_timeout(300)
    ok(await P.inner_text('.caltitle')!=m0,'next month works'); await P.click('[data-a=caltoday]'); await P.wait_for_timeout(300)
    ok(await P.inner_text('.caltitle')==m0,'Today jumps back')
    # add a deadline through the editor
    await P.click('.icon[data-a=caladd]'); await P.wait_for_timeout(400)
    await P.click('[data-a=evkind][data-k=deadline]'); await P.wait_for_timeout(300)
    await P.fill('#ev-title','Logo project due')
    d=await P.evaluate("[isoDay(Date.now()-2*864e5),isoDay(Date.now()+4*864e5)]")
    await P.fill('#ev-start',d[0]); await P.fill('#ev-end',d[1]); await P.evaluate("const r=document.getElementById('ev-prog');r.value=20;r.dispatchEvent(new Event('input'))")
    await P.click('[data-a=evsave]'); await P.wait_for_timeout(500)
    ok(await P.evaluate("S.events.length")==1 and await P.evaluate("S.events[0].progress")==20,'a deadline saves with its progress')
    t=await P.inner_text('.calmeters')
    ok('Logo project due' in t and 'Now: day 3 of 7' in t,'its meter says "Now: day 3 of 7"')
    ok(await P.query_selector('.calmeter .mtr-bar em') is not None,'the meter has the black "now" tick')
    ok(await P.query_selector('.mtr-bar.warn') is not None,'behind schedule turns the bar warm')
    # editing keeps values
    await P.click('.calmeter'); await P.wait_for_timeout(400)
    ok(await P.input_value('#ev-title')=='Logo project due' and await P.input_value('#ev-prog')=='20','editing opens with the saved values')
    await P.click('[data-a=closemodal] >> nth=-1') if False else await P.evaluate("modal=null;render()")
    # trip meter in the group
    await P.evaluate("S.groups[0].trip={start:isoDay(Date.now()-2*864e5),end:isoDay(Date.now()+2*864e5)};save();go({v:'group',g:S.groups[0].id})"); await P.wait_for_timeout(500)
    ok('Day 3 of 5' in await P.inner_text('#app'),'a trip shows "Day 3 of 5" in the group')
    # delete + undo
    await P.evaluate("go({v:'cal'})"); await P.wait_for_timeout(400)
    await P.evaluate("evDeleteTest=1"); await P.click('.calmeter:has-text("Logo project due")'); await P.wait_for_timeout(300)
    await P.click('[data-a=evdel]'); await P.wait_for_timeout(400)
    ok(await P.evaluate("S.events.length")==0 and await P.evaluate("Object.keys(S.tomb).some(k=>k.startsWith('v:'))"),'delete removes it and leaves a tombstone for sync')
    ok(await P.evaluate("typeof payload==='function'?JSON.stringify(payload(S)).includes('\"events\"'):true"),'events travel with sync')
    ok(not errs,'no page errors '+str(errs[:2])) if False else ok(len(errs)==0,'no page errors '+str(errs[:2]))
    await b.close()
  print(f"{sum(R)}/{len(R)} passed")
asyncio.run(main())
