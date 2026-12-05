import asyncio
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'; SRV='http://127.0.0.1:8787'
async def device(b, name, w=1320):
    ctx=await b.new_context(viewport={'width':w,'height':860},permissions=['camera','notifications'])
    pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.add_init_script("window.__notes=[];window.Notification=class{constructor(t,o){window.__notes.push(t+' | '+(o&&o.body))} static get permission(){return 'granted'} static requestPermission(){return Promise.resolve('granted')}};")
    await pg.goto(URL); await pg.click('[data-a=startempty]')
    await pg.evaluate("S.settings.notify.asked=true;save()")
    return pg, errs
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None)),args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    A,ea=await device(b,'Jamie'); B,eb=await device(b,'Sam',w=1100)
    # A: set up messages
    await A.evaluate("go({v:'chat'})"); await A.wait_for_timeout(200); await A.screenshot(path='c-0setup.png')
    await A.fill('#cs-name','Jamie'); await A.fill('#cs-url',SRV); await A.click('[data-a=savechatserver]'); await A.wait_for_timeout(600)
    await A.click('[data-a=newchat]'); await A.click('.opt:has-text("Group chat for Lake trip")'); await A.wait_for_timeout(900)
    inv=await A.evaluate("inviteFor(S.chats[0]).web"); print('invite:',inv[:70],'…')
    await A.screenshot(path='c-1invite.png'); await A.keyboard.press('Escape')
    await A.evaluate("S.settings.notify.on=true;save()")
    # B: join with the invite
    await B.evaluate("go({v:'chat'})"); await B.fill('#cs-name','Sam'); await B.fill('#cs-url',inv); await B.click('[data-a=savechatserver]'); await B.wait_for_timeout(1500)
    await B.evaluate("S.settings.notify.on=true;S.settings.notify.quiet=false;save()"); await A.evaluate("S.settings.notify.quiet=false;save()")
    print('B joined:', await B.evaluate("S.chats.map(c=>c.name+' linked='+!!c.gid).join()"))
    # A sends, B replies
    await A.evaluate("go({v:'chat',c:S.chats[0].id})"); await A.wait_for_timeout(300)
    await A.fill('#cm','Hey! Made a chat for the lake trip 🏕️'); await A.press('#cm','Enter'); await A.wait_for_timeout(700)
    await B.evaluate("go({v:'home'})"); await A.fill('#cm','Who still needs to pay for gas?'); await A.press('#cm','Enter'); await A.wait_for_timeout(800)
    print('B notifications while elsewhere:', await B.evaluate("window.__notes"))
    print('B unread:', await B.evaluate("unreadTotal()"))
    await B.screenshot(path='c-2bhome.png')
    await B.evaluate("go({v:'chat',c:S.chats[0].id})"); await B.wait_for_timeout(500)
    await B.type('#cm','On it, sending now'); await A.wait_for_timeout(600)
    print('A sees typing:', await A.evaluate("!!document.querySelector('.bub.typing')"))
    await A.screenshot(path='c-3typing.png')
    await B.press('#cm','Enter'); await A.wait_for_timeout(900)
    print('A receipt:', await A.evaluate("(document.querySelector('.creceipt')||{}).textContent"))
    # A adds an expense via the quick bar -> card in chat
    await A.evaluate("go({v:'home'})"); await A.fill('#iq','Firewood 24 paid by me'); await A.press('#iq','Enter'); await A.wait_for_timeout(1000)
    print('B got expense card:', await B.evaluate("S.chats[0].msgs.filter(m=>m.p.k==='expense').map(m=>m.p.desc+' '+m.p.amount+' shares:'+JSON.stringify(m.p.shares))"))
    # A sends a snap
    await A.evaluate("go({v:'chat',c:S.chats[0].id})"); await A.wait_for_timeout(300)
    await A.click('[data-a=chatattach]'); await A.click('.opt:has-text("Peek")'); await A.wait_for_timeout(1500); await A.screenshot(path='c-4snapcam.png')
    await A.click('[data-a=snapshoot]'); await A.wait_for_timeout(300); await A.fill('#sn-cap','View from the dock'); await A.click('[data-a=snapsecs][data-n="3"]'); await A.click('[data-a=snapsend]'); await A.wait_for_timeout(1500)
    await B.wait_for_timeout(500); await B.screenshot(path='c-5bchat.png')
    box=await B.query_selector('[data-peek]'); bb=await box.bounding_box()
    await B.mouse.move(bb['x']+30,bb['y']+20); await B.mouse.down(); await B.wait_for_timeout(900); await B.screenshot(path='c-6snapview.png')
    await B.mouse.up(); await B.wait_for_timeout(600)
    await A.evaluate("document.querySelector('[data-a=plus1]') && 0"); await B.evaluate("(()=>{const b=document.querySelector('.bub-row.them [data-a=plus1]'); b&&b.click()})()"); await A.wait_for_timeout(900)
    print('A sees +1 count:', await A.evaluate("(document.querySelector('.plus-count')||{}).textContent"))
    print('snap gone after view:', await B.evaluate("S.chats[0].msgs.filter(m=>m.p.k==='snap').map(m=>m.p.viewed)"), '| A sees opened:', await A.evaluate("(document.querySelector('.peek.sent')||{}).textContent"))
    # request from A to Sam
    await A.evaluate("postRequestToChat(S.chats[0],'Sam',3810,'$','Lake trip')"); await B.wait_for_timeout(900)
    await B.screenshot(path='c-7request.png'); await A.screenshot(path='c-8a.png')
    print('Pay button for Sam:', await B.evaluate("!!document.querySelector('[data-a=chatpay]')"))
    # narrow layout
    await B.set_viewport_size({'width':420,'height':860}); await B.evaluate("go({v:'chat'})"); await B.wait_for_timeout(300); await B.screenshot(path='c-9narrowlist.png')
    await B.evaluate("go({v:'chat',c:S.chats[0].id})"); await B.wait_for_timeout(300); await B.screenshot(path='c-10narrowconv.png')
    print('ERR A',ea,'B',eb); await b.close()
asyncio.run(main())
