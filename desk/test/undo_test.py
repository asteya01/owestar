"""Undo bar, redo, Ctrl+Z, recently deleted, swipe + long-press, calculator, pull to refresh, shortcuts."""
import asyncio
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
async def start(b, **kw):
    A=await b.new_page(**kw); errs=[]; A.on('pageerror',lambda e:errs.append(str(e)))
    await A.goto('http://localhost:8765/index.html'); await A.evaluate("localStorage.clear()"); await A.reload()
    await (A.tap if kw.get('has_touch') else A.click)('[data-a=startempty]')
    await A.evaluate("S.settings.notify.asked=true;save();modal=null;render()"); return A, errs
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None)))
    A,errs=await start(b, viewport={'width':1280,'height':860})
    n0=await A.evaluate("S.groups[0].expenses.length")
    # add an expense with a sum in the amount box
    await A.evaluate("openAdd(S.groups[0])"); await A.wait_for_timeout(400)
    await A.fill('#f-amount','84/3'); await A.wait_for_timeout(150)
    ok('= $28.00' in (await A.text_content('.calchint') or ''),'typing 84/3 shows = $28.00')
    await A.fill('#f-desc','Pizza night'); await A.wait_for_timeout(100)
    await A.locator('#f-desc').click(); await A.wait_for_timeout(200)
    ok(await A.input_value('#f-amount')=='28.00','leaving the box turns the sum into the amount')
    await A.click('[data-a=saveex]'); await A.wait_for_timeout(600)
    ok(await A.evaluate("S.groups[0].expenses.length")==n0+1 and await A.evaluate("S.groups[0].expenses.some(e=>e.desc==='Pizza night'&&e.amount===2800)"),'expense saved at $28.00')
    t=await A.text_content('.toast'); ok('Undo' in t and 'Edit' in t and 'to Lake trip' in t,'the bar says what was added where, with Edit and Undo, like Spotify')
    await A.screenshot(path='/tmp/t/u-bar.png')
    # no re-animation on redraw
    await A.evaluate("render()"); ok(await A.locator('.toast.fresh').count()==0,'the bar stays still when the screen redraws')
    await A.click('.toast [data-a=toastact]'); await A.wait_for_timeout(500)
    ok(await A.evaluate("route.v")=='add' and await A.input_value('#f-desc')=='Pizza night','Edit opens the expense you just added')
    await A.evaluate("go({v:'group',g:S.groups[0].id})"); await A.wait_for_timeout(500)
    # undo via the button
    await A.evaluate("openAdd(S.groups[0])"); await A.wait_for_timeout(300); await A.fill('#f-amount','12'); await A.fill('#f-desc','Coffee'); await A.click('[data-a=saveex]'); await A.wait_for_timeout(500)
    await A.click('.toast [data-a=undo]'); await A.wait_for_timeout(400)
    ok(not await A.evaluate("S.groups[0].expenses.some(e=>e.desc==='Coffee')"),'Undo removes the expense')
    t=await A.text_content('.toast'); ok('Undone' in t and 'Redo' in t,'after undoing, the bar offers Redo')
    await A.click('.toast [data-a=toastact]'); await A.wait_for_timeout(400)
    ok(await A.evaluate("S.groups[0].expenses.some(e=>e.desc==='Coffee')"),'Redo brings it back')
    # keyboard
    await A.locator('body').click(position={'x':5,'y':300}); await A.keyboard.press('Control+z'); await A.wait_for_timeout(400)
    ok(not await A.evaluate("S.groups[0].expenses.some(e=>e.desc==='Coffee')"),'Ctrl+Z undoes')
    await A.keyboard.press('Control+Shift+z'); await A.wait_for_timeout(400)
    ok(await A.evaluate("S.groups[0].expenses.some(e=>e.desc==='Coffee')"),'Ctrl+Shift+Z redoes')
    # settle up gets undo too
    await A.evaluate("go({v:'settle',g:S.groups[0].id})"); await A.wait_for_timeout(400); ns=await A.evaluate("S.groups[0].expenses.filter(e=>e.settle).length")
    await A.locator('[data-a=paid]').first.click(); await A.wait_for_timeout(500)
    await A.evaluate("document.getElementById('square')&&document.getElementById('square').click()"); await A.wait_for_timeout(400)
    ok('Undo' in (await A.text_content('.toast') or ''),'marking a payment has Undo')
    await A.click('.toast [data-a=undo]'); await A.wait_for_timeout(400)
    ok(await A.evaluate("S.groups[0].expenses.filter(e=>e.settle).length")==ns,'undoing removes the payment')
    # delete -> recently deleted -> restore
    await A.evaluate("go({v:'group',g:S.groups[0].id})"); await A.wait_for_timeout(400)
    await A.locator('.ex[data-id]').first.click(button='right'); await A.wait_for_timeout(400)
    ok(await A.locator('.sheet').count()==1,'right-click on a row opens its menu')
    await A.locator('.sheet .opt', has_text='Delete').first.click(); await A.wait_for_timeout(500)
    tr=await A.evaluate("S.trash.length"); ok(tr>=1,'a deleted expense goes to Recently deleted')
    await A.evaluate("go({v:'settings'})"); await A.wait_for_timeout(400); await A.click('[data-a=trashopen]'); await A.wait_for_timeout(400)
    await A.screenshot(path='/tmp/t/u-trash.png')
    nb=await A.evaluate("S.groups[0].expenses.length"); await A.locator('[data-a=trashrestore]').first.click(); await A.wait_for_timeout(400)
    ok(await A.evaluate("S.groups[0].expenses.length")==nb+1 and await A.evaluate("S.trash.length")==tr-1,'Restore puts it back')
    await A.keyboard.press('Escape'); await A.locator('body').click(position={'x':5,'y':300}); await A.keyboard.press('Shift+?'); await A.wait_for_timeout(300)
    ok(await A.locator('.kbd').count()==1,'? opens the keyboard shortcuts'); await A.screenshot(path='/tmp/t/u-keys.png')
    # phone: swipe, long-press, pull to refresh
    P,errs2=await start(b, viewport={'width':393,'height':852}, has_touch=True, is_mobile=True)
    await P.evaluate("go({v:'group',g:S.groups[0].id})"); await P.wait_for_timeout(600)
    row=P.locator('.ex.tap[data-id]').first; bx=await row.bounding_box(); rid=await row.get_attribute('data-id')
    x=bx['x']+bx['width']-30; y=bx['y']+bx['height']/2
    cdp=await P.context.new_cdp_session(P)
    async def drag(x0,y0,x1,y1,steps=10,hold=0):
        await cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x0,'y':y0}]})
        if hold: await P.wait_for_timeout(hold)
        for i in range(1,steps+1): await cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x0+(x1-x0)*i/steps,'y':y0+(y1-y0)*i/steps}]}); await P.wait_for_timeout(16)
        await cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    await drag(x,y,x-160,y); await P.wait_for_timeout(500)
    ok(await P.locator('.swrow.swopen .swbtn').count()==1,'swiping a row left slides out the red Remove tile')
    await P.tap('.swbtn'); await P.wait_for_timeout(600)
    ok(not await P.evaluate(f"S.groups[0].expenses.some(e=>e.id==='{rid}')") and 'Undo' in (await P.text_content('.toast') or ''),'tapping Remove deletes it, with Undo')
    await P.screenshot(path='/tmp/t/u-swipe.png')
    await P.tap('.toast [data-a=undo]'); await P.wait_for_timeout(500); ok(await P.evaluate(f"S.groups[0].expenses.some(e=>e.id==='{rid}')"),'and Undo brings it back')
    row=P.locator('.ex.tap[data-id]').first; bx=await row.bounding_box(); x=bx['x']+40; y=bx['y']+bx['height']/2
    await drag(x,y,x+160,y); await P.wait_for_timeout(600); ok(await P.evaluate("route.v")=='add','swiping right opens it to edit')
    await P.evaluate("go({v:'group',g:S.groups[0].id})"); await P.wait_for_timeout(600)
    row=P.locator('.ex.tap[data-id]').first; bx=await row.bounding_box()
    await cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':bx['x']+60,'y':bx['y']+20}]}); await P.wait_for_timeout(700); await cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); await P.wait_for_timeout(400)
    ok(await P.locator('.sheet').count()==1,'long-press on a row opens its menu'); await P.evaluate("sheet=null;render()")
    await P.evaluate("go({v:'home'})"); await P.wait_for_timeout(700)
    await drag(200,260,200,560,steps=14); await P.wait_for_timeout(1500)
    ok('All caught up' in (await P.text_content('.toast') or '') or 'Up to date' in (await P.text_content('.toast') or ''),'pull down to refresh')
    ok(not errs and not errs2, f'no page errors {errs+errs2}')
    print(f'{sum(R)}/{len(R)} passed'); await b.close()
asyncio.run(main())
