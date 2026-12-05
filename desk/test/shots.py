import asyncio
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'; SRV='http://127.0.0.1:8787'; OUT='/home/claude/cf/owestar-site/img/'
async def dev(b,w=1440,h=900):
    ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=1.5,permissions=['camera'])
    pg=await ctx.new_page(); await pg.goto(URL); await pg.evaluate("S.settings.notify.asked=true;S.settings.style='material';S.settings.mode='light';save()"); await pg.click('[data-a=startempty]'); await pg.wait_for_timeout(300); return pg
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None)),args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    A=await dev(b)
    await A.evaluate("S.me.name='Jamie';save();go({v:'home'})"); await A.wait_for_timeout(400); await A.screenshot(path=OUT+'s-home.png')
    # scan: upload the receipt, assign
    await A.evaluate("go({v:'group',g:'lake'});startScan()"); await A.set_input_files('#sc-file','receipt.png')
    for _ in range(200):
      if await A.evaluate("SC&&SC.step==='review'"): break
      await A.wait_for_timeout(500)
    await A.fill('#sc-assign','Sam had the burger, Alex and I shared the wine, everyone split the fries, I had the pasta'); await A.click('[data-a=scauto]'); await A.wait_for_timeout(300)
    await A.evaluate("document.querySelector('.body').scrollTop=520"); await A.wait_for_timeout(200); await A.screenshot(path=OUT+'s-scan.png')
    # why this number
    await A.evaluate("go({v:'group',g:'lake'})"); await A.wait_for_timeout(200); await A.evaluate("modal={kind:'explain',g:'lake',m:'alex'};render()"); await A.wait_for_timeout(300); await A.screenshot(path=OUT+'s-why.png')
    await A.evaluate("modal=null;render()")
    # chat between two devices
    await A.evaluate(f"S.settings.chatServer='{SRV}';save()")
    await A.evaluate("newChat({name:'Lake trip',gid:'lake'}).then(c=>window._c=c)"); await A.wait_for_timeout(1200)
    inv=await A.evaluate("inviteFor(window._c).web")
    B=await dev(b); await B.evaluate("S.me.name='Sam';save()"); await B.evaluate(f"joinInvite({inv!r})"); await B.wait_for_timeout(1500)
    C=await dev(b); await C.evaluate("S.me.name='Alex';save()"); await C.evaluate(f"joinInvite({inv!r})"); await C.wait_for_timeout(1500)
    async def say(pg,t): await pg.evaluate(f"sendChat(S.chats[0],{{k:'text',text:{t!r}}})"); await pg.wait_for_timeout(500)
    await say(A,'Cabin is booked for Friday 🏕️'); await say(B,'Amazing. I grabbed groceries on the way'); await say(C,'I’ll cover gas then')
    await A.evaluate("go({v:'home'})"); await A.fill('#iq','Firewood 24 paid by me'); await A.press('#iq','Enter'); await A.wait_for_timeout(900)
    await B.evaluate("(()=>{const c=S.chats[0];const m=c.msgs.find(x=>x.p.k==='expense');if(m){m.plus=m.plus||{};m.plus[S.devId]=1;sendChat(c,{k:'plus',to:m.id,on:true})}})()"); await B.wait_for_timeout(700)
    await A.evaluate("postRequestToChat(S.chats[0],'Alex',4320,'$','Lake trip')"); await A.wait_for_timeout(700)
    await say(C,'Paying you now!')
    await C.evaluate("go({v:'chat',c:S.chats[0].id})"); await C.wait_for_timeout(600); await C.screenshot(path=OUT+'s-chat.png')
    await b.close()
asyncio.run(main())
