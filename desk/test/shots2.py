import asyncio
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'; SRV='http://127.0.0.1:8787'; OUT='/tmp/shots/'
import os; os.makedirs(OUT, exist_ok=True)
async def dev(b,name,w=1440,h=900):
    ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=1.5,permissions=['camera','microphone'])
    pg=await ctx.new_page(); await pg.goto(URL); await pg.evaluate("localStorage.clear()"); await pg.reload()
    await pg.evaluate("S.settings.notify.asked=true;S.settings.style='material';S.settings.mode='light';save()"); await pg.click('[data-a=startempty]'); await pg.wait_for_timeout(300)
    await pg.evaluate(f"S.me.name='{name}';S.settings.chatServer='{SRV}';save()"); return pg
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None)),args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    A=await dev(b,'Jamie')
    await A.evaluate("newChat({name:'Lake trip',gid:'lake'}).then(c=>window._c=c)"); await A.wait_for_timeout(1200)
    inv=await A.evaluate("inviteFor(window._c).web")
    B=await dev(b,'Sam'); await B.evaluate(f"joinInvite({inv!r})"); await B.wait_for_timeout(1500)
    C=await dev(b,'Alex'); await C.evaluate(f"joinInvite({inv!r})"); await C.wait_for_timeout(1500)
    async def say(pg,t,extra=''): await pg.evaluate(f"sendChat(S.chats[0],{{k:'text',text:{t!r}{extra}}})"); await pg.wait_for_timeout(450)
    await say(A,'Cabin is booked for Friday 🏕️')
    await say(A,'Door code is 4821, wifi is lakehouse22')
    code=await A.evaluate("S.chats[0].msgs.find(m=>m.p.text&&m.p.text.startsWith('Door')).id")
    await A.evaluate(f"(()=>{{const c=S.chats[0],m=c.msgs.find(x=>x.id==='{code}');m.pinned=Date.now();sendChat(c,{{k:'pin',to:m.id,on:true}})}})()"); await A.wait_for_timeout(500)
    await say(B,'@Alex can you grab ice on the way?',",at:['Alex']")
    await A.evaluate("go({v:'home'})"); await A.fill('#iq','Firewood 24 paid by me'); await A.press('#iq','Enter'); await A.wait_for_timeout(900)
    await A.evaluate("sendChat(S.chats[0],{k:'poll',q:'Dinner on Saturday?',opts:['Tacos at the dock','Grill at the cabin','Pizza in town']})"); await A.wait_for_timeout(700)
    pl=await A.evaluate("S.chats[0].msgs.find(m=>m.p.k==='poll').id")
    for X,i in ((A,1),(B,1),(C,0)): await X.evaluate(f"(()=>{{const c=S.chats[0];const m=c.msgs.find(x=>x.id==='{pl}');m.votes=m.votes||{{}};m.votes[S.devId]={i};sendChat(c,{{k:'vote',to:m.id,i:{i}}})}})()"); await X.wait_for_timeout(300)
    await C.evaluate("go({v:'chat',c:S.chats[0].id})"); await C.wait_for_timeout(300)
    await C.click('[data-a=recstart]'); await C.wait_for_timeout(4200); await C.click('[data-a=recsend]'); await C.wait_for_timeout(1500)
    await A.evaluate("postRequestToChat(S.chats[0],'Alex',4320,'$','Lake trip')"); await A.wait_for_timeout(900)
    await B.evaluate("go({v:'chat',c:S.chats[0].id})"); await B.wait_for_timeout(1200)
    await B.evaluate("chatStick=true;render()"); await B.wait_for_timeout(600); await B.screenshot(path=OUT+'s-chat.png')
    # trip report preview
    html=await A.evaluate("reportHTML(S.groups.find(g=>g.id==='lake'))")
    rp=await b.new_page(viewport={'width':900,'height':1100},device_scale_factor=2); await rp.set_content(html); await rp.wait_for_timeout(400); await rp.screenshot(path=OUT+'s-report.png')
    await b.close()
asyncio.run(main())
