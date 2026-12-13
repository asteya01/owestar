"""Swipe to remove (phones): a red Remove tile for expenses, bills and subscriptions. Wide layout: a Remove button."""
import asyncio, os
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
SEED="""(()=>{const g=S.groups[0];const m=g.members.map(x=>x.id);
S.bills=[{id:'b1',kind:'bill',g:g.id,label:'Rent',amount:120000,paidBy:m[0],due:1,period:'monthly',who:[],logged:[]},
{id:'b2',kind:'sub',g:g.id,label:'Netflix',amount:1599,paidBy:m[0],due:5,period:'monthly',who:m,logged:[]}];save();})()"""
async def swipe(A, sel, dx):
    bb=await A.locator(sel).first.bounding_box(); x=bb['x']+bb['width']-30; y=bb['y']+bb['height']/2
    await A.mouse.move(x,y); await A.mouse.down(); 
    for i in range(1,9): await A.mouse.move(x-dx*i/8,y); await A.wait_for_timeout(15)
    await A.mouse.up(); await A.wait_for_timeout(450)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)))
    A=await b.new_page(viewport={'width':390,'height':844}); errs=[]; A.on('pageerror',lambda e:errs.append(str(e)))
    await A.goto('http://localhost:8765/index.html'); await A.evaluate("localStorage.clear()"); await A.reload()
    await A.click('[data-a=startempty]'); await A.evaluate("S.settings.notify.asked=true;save();modal=null;render()")
    await A.evaluate(SEED)
    # ---- bills + subscriptions
    await A.evaluate("go({v:'rent'})"); await A.wait_for_timeout(500)
    ok(await A.locator('.swrow[data-swd=bill]').count()==2,'bill and subscription rows are swipeable')
    ok(await A.locator('.swrow .del').first.is_hidden(),'phone layout hides the small remove icon')
    await swipe(A,'.swrow[data-swd=bill] >> nth=0',130)
    ok(await A.locator('.swrow.swopen .swbtn').count()==1,'a short swipe opens the red Remove tile')
    await A.screenshot(path='/tmp/t/sw-open.png')
    await A.click('.swbtn'); await A.wait_for_timeout(600)
    ok(await A.evaluate("S.bills.length")==1 and await A.evaluate("S.bills[0].id")=='b2','tapping Remove deletes the bill')
    ok('Removed Rent' in (await A.text_content('.toast') or ''),'the bar says Removed Rent')
    await A.click('.toast [data-a=undo]'); await A.wait_for_timeout(500)
    ok(await A.evaluate("S.bills.length")==2,'Undo brings the bill back')
    # open then tap elsewhere closes, no navigation
    await swipe(A,'.swrow[data-swd=bill] >> nth=1',130)
    ok(await A.locator('.swrow.swopen').count()==1,'second row opens')
    await A.click('.swrow.swopen .t'); await A.wait_for_timeout(500)
    ok(await A.locator('.swrow.swopen').count()==0 and await A.evaluate("route.v")=='rent','tapping the open row closes it')
    # full swipe removes at once
    await swipe(A,'.swrow[data-swd=bill] >> nth=1',300)
    ok(await A.evaluate("S.bills.length")==1,'a full swipe removes the subscription')
    await A.click('.toast [data-a=undo]'); await A.wait_for_timeout(400)
    # tiny drag does nothing
    await swipe(A,'.swrow[data-swd=bill] >> nth=0',30)
    ok(await A.evaluate("S.bills.length")==2 and await A.locator('.swrow.swopen').count()==0,'a tiny drag leaves the row alone')
    # ---- expenses
    await A.evaluate("go({v:'group',g:S.groups[0].id})"); await A.wait_for_timeout(500)
    n=await A.evaluate("S.groups[0].expenses.length"); ok(n>0 and await A.locator('.swrow.ex').count()>0,'expense rows are swipeable')
    await swipe(A,'.swrow.ex >> nth=0',130)
    ok(await A.locator('.swrow.swopen .swbtn').count()==1,'expense row shows the Remove tile')
    await A.click('.swbtn'); await A.wait_for_timeout(600)
    ok(await A.evaluate("S.groups[0].expenses.length")==n-1,'Remove deletes the expense')
    await A.click('.toast [data-a=undo]'); await A.wait_for_timeout(500)
    ok(await A.evaluate("S.groups[0].expenses.length")==n,'Undo brings the expense back')
    await A.screenshot(path='/tmp/t/sw-group.png')
    ok(not errs,'no page errors '+str(errs[:2]))
    # ---- wide layout: a Remove button, no swipe
    W=await b.new_page(viewport={'width':1280,'height':860}); werr=[]; W.on('pageerror',lambda e:werr.append(str(e)))
    await W.goto('http://localhost:8765/index.html'); await W.evaluate("localStorage.clear()"); await W.reload()
    await W.click('[data-a=startempty]'); await W.evaluate("S.settings.notify.asked=true;save();modal=null;render()")
    await W.evaluate(SEED); await W.evaluate("go({v:'rent'})"); await W.wait_for_timeout(500)
    d=W.locator('.swrow[data-swd=bill] .del').first
    ok(await d.is_visible() and 'Remove' in (await d.text_content()),'PC shows a labeled Remove button on every row')
    await W.screenshot(path='/tmp/t/sw-wide-bills.png')
    await d.click(); await W.wait_for_timeout(500)
    ok(await W.evaluate("S.bills.length")==1,'PC Remove deletes the bill')
    await W.evaluate("go({v:'group',g:S.groups[0].id})"); await W.wait_for_timeout(500)
    dd=W.locator('.swrow.ex .del').first; ok(await dd.is_visible(),'PC shows Remove on expenses')
    await W.screenshot(path='/tmp/t/sw-wide-group.png')
    n=await W.evaluate("S.groups[0].expenses.length"); await dd.click(); await W.wait_for_timeout(500)
    ok(await W.evaluate("S.groups[0].expenses.length")==n-1,'PC Remove deletes the expense')
    ok(not werr,'no page errors on PC')
    await b.close()
  print(f"{sum(R)}/{len(R)} passed")
asyncio.run(main())
