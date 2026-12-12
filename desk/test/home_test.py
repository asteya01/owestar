"""Home engagement cards and the richer empty states."""
import asyncio, os
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None))
    ctx=await b.new_context(viewport={'width':390,'height':844}); P=await ctx.new_page(); errs=[]; P.on('pageerror',lambda e:errs.append(str(e)))
    await P.goto('http://localhost:8765/index.html'); await P.evaluate("localStorage.clear()"); await P.reload()
    await P.click('[data-a=startempty]'); await P.evaluate("window.__G=JSON.parse(JSON.stringify(S.groups[0]));S.groups=[];S.friends=[];save();S.settings.notify.asked=true;S.settings.demoSeen=true;modal=null;go({v:'home'})"); await P.wait_for_timeout(500)
    t=await P.inner_text('#app')
    ok('Start with a group' in t and await P.query_selector('.empty [data-a=newgroup]') is not None,'no groups: clear first step with a Make a group button')
    ok(await P.query_selector('.empty [data-a=demostart]') is not None,'no groups: offers to show how it works')
    ok(await P.query_selector('.hnext:not(.hello)') is None and await P.query_selector('.hnext.hello') is not None,'before a group, Pip says hello instead of a nudge')
    # group with no expenses
    await P.evaluate("window.__G.id='g1';window.__G.expenses=[];window.__G.repeats=[];S.groups.push(window.__G);save();go({v:'home'})"); await P.wait_for_timeout(500)
    ok('Add your first expense' in await P.inner_text('.hnext'),'a group with no expenses nudges "Add your first expense"')
    await P.evaluate("go({v:'group',g:'g1'})"); await P.wait_for_timeout(500)
    ok(await P.query_selector('.empty [data-a=add]') is not None and await P.query_selector('.empty [data-a=scan]') is not None,'empty group offers Add expense and Scan a bill')
    # with an expense, glance strip and tip appear, nudge moves on
    await P.evaluate("(()=>{const g=S.groups[0],ids=g.members.map(m=>m.id);g.expenses.push({id:'e1',desc:'Dinner',amount:4200,date:Date.now(),cat:'food',payers:{[ids[0]]:4200},type:'equal',values:Object.fromEntries(ids.map(i=>[i,1]))})})();save();go({v:'home'})"); await P.wait_for_timeout(500)
    ok(await P.query_selector('.hglance') is not None and await P.query_selector('.htip') is not None,'glance strip and tip of the day show')
    ok('Add your first expense' not in await P.inner_text('.hnext'),'the nudge moves on after the first expense')
    ok('1' in await P.inner_text('.hglance'),'the strip counts this month\'s expense')
    for v,txt in [('rent','Add a bill'),('activity','Add expense')]:
        pass
    await P.evaluate("S.bills=[];save();go({v:'rent'})"); await P.wait_for_timeout(400)
    ok('Add a bill' in await P.inner_text('#app'),'empty bills screen has an Add a bill button')
    await P.evaluate("S.groups=[];S.friends=[];S.bills=[];save();go({v:'friends'})"); await P.wait_for_timeout(400)
    ok('don’t need the app' in await P.inner_text('#app'),'empty friends screen explains friends need no app')
    ok(not errs,'no page errors '+str(errs[:2]))
    await b.close()
  print(f"{sum(R)}/{len(R)} passed")
asyncio.run(main())
