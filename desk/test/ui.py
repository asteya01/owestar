import asyncio
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None)),args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    errs=[]
    async def page(w,h,style,mode):
      ctx=await b.new_context(viewport={'width':w,'height':h},permissions=['camera']); pg=await ctx.new_page()
      pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
      await pg.goto(URL); await pg.evaluate('S.settings.notify.asked=true'); await pg.evaluate(f"S.settings.style='{style}';S.settings.mode='{mode}';save();render()"); return pg
    pg=await page(1320,860,'material','light')
    await pg.wait_for_timeout(1200); await pg.screenshot(path='shot-m-00welcome.png')
    await pg.click('[data-a=startempty]')
    shots=[('home',"go({v:'home'})"),('friends',"go({v:'friends'})"),('friend',"go({v:'friend',f:'f_alex'})"),('group',"go({v:'group',g:'lake'})"),('owe',"go({v:'owe'})"),('total',"go({v:'total'})"),('rent',"go({v:'rent'})"),('settings',"go({v:'settings'})"),('add',"openAdd(S.groups[0])"),('friendedit',"openFriendForm(null)"),('newgroup',"document.querySelector('[data-a=newgroup]').click()"),('settle',"go({v:'settle',g:'lake'})"),('scan',"startScan()")]
    for i,(n,js) in enumerate(shots):
      await pg.evaluate(js); await pg.wait_for_timeout(250); await pg.screenshot(path=f'shot-m-{i+1:02d}{n}.png')
    await pg.evaluate("go({v:'owe'})"); await pg.click('[data-a=payfriend]'); await pg.wait_for_timeout(200); await pg.screenshot(path='shot-m-20pay.png')
    await pg.keyboard.press('Escape'); await pg.click('[data-a=requestfriend]'); await pg.wait_for_timeout(200); await pg.screenshot(path='shot-m-21request.png')
    await pg.keyboard.press('Escape'); await pg.keyboard.press('Control+k'); await pg.wait_for_timeout(150); await pg.screenshot(path='shot-m-22quick.png')
    await pg.keyboard.press('Escape')
    # payment flow: Sam has venmo; you owe Sam? check balances
    print('balances', await pg.evaluate("JSON.stringify(S.friends.map(f=>[f.name,friendBal(f).net]))"))
    pg2=await page(1320,860,'glass','dark'); await pg2.click('[data-a=startempty]')
    for n,js in [('home',"go({v:'home'})"),('friend',"go({v:'friend',f:'f_sam'})"),('group',"go({v:'group',g:'lake'})"),('settings',"go({v:'settings'})"),('owe',"go({v:'owe'})")]:
      await pg2.evaluate(js); await pg2.wait_for_timeout(250); await pg2.screenshot(path=f'shot-g-{n}.png')
    pg3=await page(1320,860,'glass','light'); await pg3.click('[data-a=startempty]'); await pg3.screenshot(path='shot-gl-home.png')
    await pg3.evaluate("route.g='lake';openAdd(S.groups[0])"); await pg3.wait_for_timeout(200); await pg3.screenshot(path='shot-gl-add.png')
    for st,md in [('glass','light'),('material','dark')]:
      p4=await page(420,880,st,md); await p4.click('[data-a=startempty]'); await p4.wait_for_timeout(200); await p4.screenshot(path=f'shot-n-{st}-home.png')
      await p4.evaluate("go({v:'friends'})"); await p4.wait_for_timeout(200); await p4.screenshot(path=f'shot-n-{st}-friends.png')
    print('ERRORS',errs[:8])
    await b.close()
asyncio.run(main())
