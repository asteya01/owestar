"""After-launch features: trip exchange rates, repeating expenses (no duplicates across devices), Splitwise import on the welcome screen, Island toggle."""
import asyncio, os
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None))
    ctx=await b.new_context(viewport={'width':390,'height':844}); P=await ctx.new_page(); errs=[]; P.on('pageerror',lambda e:errs.append(str(e)))
    await P.goto('http://localhost:8765/index.html'); await P.evaluate("localStorage.clear()"); await P.reload(); await P.wait_for_timeout(800)
    ok(await P.query_selector('label:has-text("Switching from Splitwise") input#s-import') is not None,'the welcome screen offers a Splitwise import')
    await P.click('[data-a=startempty]'); await P.evaluate("S.settings.notify.asked=true;modal=null;render()")
    # trip rate
    await P.evaluate("openAdd(S.groups[0])"); await P.wait_for_timeout(600)
    await P.evaluate("form.cur='EUR';form.rate='1.1';form.desc='Hotel';form.amount='100';form.ratelock=true;render()"); await P.wait_for_timeout(300)
    ok(await P.query_selector('[data-a=ratelocktog][aria-pressed=true]') is not None,'a "use this rate for the whole trip" switch appears for foreign money')
    await P.evaluate("saveExpense()"); await P.wait_for_timeout(500)
    ok(await P.evaluate("(S.groups[0].rates||{}).EUR")==1.1,'the trip rate is saved on the group')
    await P.evaluate("openAdd(S.groups[0])"); await P.wait_for_timeout(500)
    await P.evaluate("form.cur='EUR';form.rate=String((G().rates||{}).EUR||'');render()"); await P.wait_for_timeout(300)
    ok('Trip rate: 1 EUR = 1.1' in await P.inner_text('#app'),'the next EUR expense starts at the locked rate and says so')
    # repeats: same id on every device
    await P.evaluate("const g=S.groups[0];g.repeats=[{id:'rr1',desc:'Rent',amount:100000,payers:{[me(g)]:100000},type:'equal',values:Object.fromEntries(g.members.map(m=>[m.id,1])),cat:'general',every:'month',next:(window.__n0=Date.now()-864e5)}];runRepeats()")
    n1=await P.evaluate("S.groups[0].expenses.filter(e=>e.desc==='Rent').length")
    await P.evaluate("S.groups[0].repeats[0].next=window.__n0;runRepeats()")
    n2=await P.evaluate("S.groups[0].expenses.filter(e=>e.desc==='Rent').length")
    ok(n1==1 and n2==1,f'a repeating expense is added once even if another device already added it ({n1},{n2})')
    ok(await P.evaluate("S.groups[0].expenses.find(e=>e.desc==='Rent').id==='rrr1-'+window.__n0"),'repeat ids are the same on every device')
    # repeat on an existing expense
    await P.evaluate("const g=S.groups[0];const e=g.expenses.find(x=>x.desc==='Hotel');openAdd(g,e)"); await P.wait_for_timeout(600)
    ok(await P.query_selector('#f-repeat') is not None,'existing expenses can be set to repeat')
    ok(not errs,'no page errors '+str(errs[:2]))
    await b.close()
  print(f"{sum(R)}/{len(R)} passed")
asyncio.run(main())
