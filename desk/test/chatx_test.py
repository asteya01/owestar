"""Chat reactions and swipes between two devices."""
import asyncio, json
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'; SRV='http://127.0.0.1:8787'; R=[]
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
async def device(b,name,mobile=False):
    ctx=await b.new_context(viewport={'width':390,'height':844} if mobile else {'width':1280,'height':860},has_touch=mobile,is_mobile=mobile,device_scale_factor=2 if mobile else 1)
    pg=await ctx.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)))
    await pg.add_init_script("window.__notes=[];window.Notification=class{constructor(t,o){window.__notes.push(t+' | '+(o&&o.body))} static get permission(){return 'granted'} static requestPermission(){return Promise.resolve('granted')} close(){} }")
    await pg.goto(URL); await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.click('[data-a=startempty]')
    await pg.evaluate(f"S.settings.notify.asked=true; S.settings.notify.on=true; S.settings.notify.quiet=false; S.settings.notify.messages=true; S.me.name='{name}'; S.settings.chatServer='{SRV}'; save()")
    return pg
async def drag(pg, x0, y0, dx, steps=10, hold=0):
    cdp=await pg.context.new_cdp_session(pg)
    await cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x0,'y':y0}]})
    if hold: await pg.wait_for_timeout(hold)
    for i in range(1,steps+1): await cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x0+dx*i/steps,'y':y0}]}); await pg.wait_for_timeout(16)
    return cdp
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None)))
    A=await device(b,'Jamie'); B=await device(b,'Sam',mobile=True)
    await A.evaluate("newChat({name:'Lake trip',gid:S.groups[0].id})"); await A.wait_for_timeout(800)
    inv=await A.evaluate("inviteFor(S.chats[0]).web"); await B.evaluate(f"joinInvite({json.dumps(inv)})"); await B.wait_for_timeout(1500)
    await A.evaluate("go({v:'chat',c:S.chats[0].id})"); await B.evaluate("go({v:'chat',c:S.chats[0].id})")
    await A.evaluate("sendChat(S.chats[0],{k:'text',text:'Cabin is booked for Friday 🎉'})"); await A.wait_for_timeout(1500)
    await A.evaluate("sendChat(S.chats[0],{k:'text',text:'Who is bringing the speaker?'})"); await A.wait_for_timeout(1500)
    await B.wait_for_timeout(500)
    # desktop: the smiley opens the bar
    L=A.locator('#cmsgs .bub-row[data-id]').last; await L.locator('.bub').hover(); await L.locator('[data-a=rxopen]').click(); await A.wait_for_timeout(300)
    ok(await A.locator('.rxbar button[data-rx]').count()==6,'on a computer, the smiley next to a message opens six reactions'); await A.screenshot(path='/tmp/t/rx-bar.png')
    await A.click('.rxbar [data-rx="😂"]'); await A.wait_for_timeout(1500)
    ok(await A.locator('#cmsgs .bub-row[data-id]').last.locator('.rxchip').count()==1,'the reaction shows under the message')
    ok(await B.evaluate("(m=>Object.values(m.reacts||{}).includes('😂'))(S.chats[0].msgs.find(m=>m.p.text==='Who is bringing the speaker?'))"),'and arrives on the other phone')
    # phone: long-press opens the bar, Sam reacts ❤️ to the first message
    first=B.locator('#cmsgs .bub-row[data-id]').first; bb=await first.locator('.bub').bounding_box()
    cdp=await B.context.new_cdp_session(B)
    await cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':bb['x']+20,'y':bb['y']+12}]}); await B.wait_for_timeout(650)
    ok(await B.locator('.rxbar').count()==1,'on a phone, long-pressing a message shows the reaction bar'); await B.screenshot(path='/tmp/t/rx-lp.png')
    await cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); await B.wait_for_timeout(100)
    await B.click('.rxbar [data-rx="❤️"]'); await B.wait_for_timeout(1500)
    notes=await A.evaluate("window.__notes"); ok(any('reacted ❤️' in n for n in notes),f'the sender is told about the reaction: {notes[-1:]}')
    ok(await A.locator('.rxchip:has-text("❤️")').count()==1,'Jamie sees Sam’s heart')
    # tapping your own reaction takes it back
    await B.click('.rxchip:has-text("❤️")'); await B.wait_for_timeout(1500)
    ok(await A.locator('.rxchip:has-text("❤️")').count()==0,'tapping your reaction again removes it everywhere')
    # swipe left to reply
    last=B.locator('#cmsgs .bub-row[data-id]').last; bb=await last.locator('.bub').bounding_box()
    cdp=await drag(B, bb['x']+bb['width']-20, bb['y']+12, -90)
    ok(await B.evaluate("document.querySelector('#cmsgs .bub-row.armed')!==null"),'swiping a message left arms the reply'); await B.screenshot(path='/tmp/t/rx-swreply.png')
    await cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); await B.wait_for_timeout(400)
    ok(await B.locator('.cctx:has-text("Replying to Jamie")').count()==1,'letting go starts a reply to it')
    # swipe right to see times
    bb=await last.locator('.bub').bounding_box()
    cdp=await drag(B, bb['x']+10, bb['y']+12, 90)
    ok(await B.evaluate("document.getElementById('cmsgs').classList.contains('swtimes') && parseFloat(getComputedStyle(document.getElementById('cmsgs')).getPropertyValue('--tx'))>40"),'swiping right slides the messages over and shows every time'); await B.screenshot(path='/tmp/t/rx-swtimes.png')
    await cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); await B.wait_for_timeout(400)
    ok(not await B.evaluate("document.getElementById('cmsgs').classList.contains('swtimes')"),'and it springs back when you let go')
    ok(not A.errs and not B.errs,'no page errors '+str(A.errs+B.errs))
    await b.close()
  print(f'{sum(R)}/{len(R)} passed')
asyncio.run(main())
