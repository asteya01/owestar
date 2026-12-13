"""Website screenshots from the CURRENT app (Quiet design, new logo). Output: /tmp/shots/*.png at 2160x1350 (+ report)."""
import asyncio, os
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'; OUT='/tmp/shots/'; os.makedirs(OUT,exist_ok=True)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None))
    ctx=await b.new_context(viewport={'width':860,'height':537},device_scale_factor=2.5116)
    A=await ctx.new_page(); await A.goto(URL); await A.evaluate("localStorage.clear()"); await A.reload()
    await A.evaluate("S.settings.notify.asked=true;S.settings.mode='light';S.settings.pip=false;S.welcomed=true;save()"); await A.reload(); await A.wait_for_timeout(1200)
    await A.evaluate("document.querySelectorAll('.setupcard,#pipfab').forEach(x=>x.remove())")
    async def shot(n, wheel=0):
      await A.wait_for_timeout(900)
      if wheel: await A.mouse.move(430,380); await A.mouse.wheel(0,wheel); await A.wait_for_timeout(700)
      await A.evaluate("document.querySelectorAll('#pipfab,#pipsay').forEach(x=>x.remove())")
      await A.screenshot(path=OUT+n+'.png')
    print(await A.evaluate("JSON.stringify({g:S.groups.map(g=>g.name),f:S.friends.length,route})"))
    await A.evaluate("go({v:'home'})"); await shot('s-home')
    # scan: review step with a restaurant bill
    await A.evaluate("""(()=>{const g=S.groups.find(x=>x.name==='Lake trip')||S.groups[0];const ids=g.members.map(m=>m.id);route={v:'scan',g:g.id,from:{v:'home'}};
      SC={step:'review',g:g.id,devices:[],deviceId:'',stream:null,image:null,progress:0,status:'',err:'',assign:'',note:'Everyone shares every item for now. Tap names, or type who had what and press Split it.',
      result:{merchant:'Harbor Grill',kind:'receipt',engine:'device',raw:'',items:[{name:'Burger',price:1650,who:[ids[1]]},{name:'Pasta Carbonara',price:1800,who:[ids[0]]},{name:'Bottle of Wine',price:3000,who:[ids[0],ids[2]]},{name:'Fries',price:600,who:ids.slice()}],tax:552,tip:1242,fees:0,discount:0,subtotal:7050,total:8844}};render();const b=document.querySelector('.body');if(b)b.scrollTop=220;})()"""); await shot('s-scan', 330)
    # why this number
    await A.evaluate("(()=>{const g=S.groups.find(x=>x.name==='Lake trip')||S.groups[0];SC=null;go({v:'group',g:g.id});})()"); await A.wait_for_timeout(500)
    await A.evaluate("modal={kind:'explain',g:route.g,m:S.groups.find(x=>x.id===route.g).members.find(m=>m.id!==me(S.groups.find(x=>x.id===route.g))).id};render()"); await shot('s-why')
    await A.evaluate("modal=null;render()")
    # chat (local only)
    SRV='http://127.0.0.1:8787'
    await A.evaluate(f"S.me.name='Jamie';S.settings.chatServer='{SRV}';save()")
    await A.evaluate("newChat({name:'Lake trip',gid:S.groups.find(x=>x.name==='Lake trip').id}).then(c=>window._c=c)"); await A.wait_for_timeout(1500)
    async def say(t,extra=''): await A.evaluate(f"sendChat(S.chats[0],{{k:'text',text:{t!r}{extra}}})"); await A.wait_for_timeout(450)
    await say('Cabin is booked for Friday 🏕️'); await say('Door code is 4821, wifi is lakehouse22')
    await A.evaluate("(()=>{const c=S.chats[0],m=c.msgs.find(x=>x.p.text&&x.p.text.startsWith('Door'));m.pinned=Date.now();sendChat(c,{k:'pin',to:m.id,on:true})})()"); await A.wait_for_timeout(500)
    await A.evaluate("sendChat(S.chats[0],{k:'poll',q:'Dinner on Saturday?',opts:['Tacos at the dock','Grill at the cabin','Pizza in town']})"); await A.wait_for_timeout(700)
    await A.evaluate("postRequestToChat(S.chats[0],'Alex',4320,'$','Lake trip')"); await A.wait_for_timeout(900)
    await A.evaluate("go({v:'chat',c:S.chats[0].id});chatStick=true;render()"); await A.wait_for_timeout(900); await shot('s-chat')
    # report
    html=await A.evaluate("reportHTML(S.groups.find(g=>g.name==='Lake trip')||S.groups[0])")
    rp=await b.new_page(viewport={'width':600,'height':733},device_scale_factor=3.04); await rp.set_content(html); await rp.add_style_tag(content='body{padding:30px 32px!important;box-sizing:border-box}'); await rp.wait_for_timeout(500); await rp.screenshot(path=OUT+'s-report.png')
    await b.close()
asyncio.run(main())
