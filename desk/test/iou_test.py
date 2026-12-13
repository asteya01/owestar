import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
    A=await b.new_page(viewport={'width':1280,'height':860}); errs=[]; A.on('pageerror',lambda e:errs.append(str(e)))
    await A.goto('http://localhost:8765/index.html'); await A.evaluate("localStorage.clear()"); await A.reload()
    await A.click('[data-a=startempty]') if await A.query_selector('[data-a=startempty]') else None
    await A.evaluate("S.settings.notify.asked=true;save();modal=null;render()")
    print('icons',await A.evaluate("['north_east','south_west'].map(i=>!!ICONS[i])"))
    # make a friend "mark" via a group
    await A.evaluate("S.groups=[];S.friends=[];const g={id:uid(),name:'Home',cur:'$',code:'USD',trip:null,icon:1,color:0,members:[{id:'me1',name:'You'},{id:'mk',name:'mark'}],expenses:[]};S.groups.push(g);syncFriends();save();render()")
    async def say(q):
      await A.evaluate("pcOpen()"); await A.wait_for_timeout(250)
      sel='#pipchat input[name=q], .pipmount input[name=q]'
      await A.fill(sel,q); await A.press(sel,'Enter'); await A.wait_for_timeout(1500)
    await say('make it so i owe mark 2 dollars for chat gpt')
    print(await A.evaluate("S.pipChat.map(m=>m.r+': '+(m.t||'')+(m.card?' [card '+m.card.amount+']':'')).join('\\n')"))
    await say('no add that expense'); await A.wait_for_timeout(500)
    print(await A.evaluate("S.pipChat.slice(-1)[0].t"))
    net=await A.evaluate("friendBal(S.friends[0]).net"); print('IOU net -200:', 'OK' if net==-200 else 'FAIL', net)
    await A.screenshot(path='/tmp/t/iou-pip.png')
    await A.evaluate("pcClose&&pcClose();go({v:'friend',f:S.friends[0].id})"); await A.wait_for_timeout(600)
    await A.click('[data-a=iou][data-dir=owed]'); await A.wait_for_timeout(700)
    r=await A.evaluate("form.paidBy==='me1'&&form.inc.mk===true&&form.inc.me1===false"); print('They-owe-me button:', 'OK' if r else 'FAIL'); print(errs[:3]); await b.close()
asyncio.run(main())
