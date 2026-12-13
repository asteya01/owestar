import asyncio
from playwright.async_api import async_playwright
async def main():
  ok=0;tot=0
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for vp in ({'width':390,'height':844},{'width':1280,'height':860}):
      A=await b.new_page(viewport=vp); await A.goto('http://localhost:8765/index.html'); await A.evaluate("localStorage.clear()"); await A.reload()
      await A.click('[data-a=startempty]'); await A.evaluate("S.settings.notify.asked=true;save();modal=null;render()")
      async def ask(q):
        await A.evaluate("go({v:'home'})"); await A.evaluate("pcOpen()"); await A.wait_for_timeout(250)
        await A.fill('#pipchat input[name=q], .pipmount input[name=q]',q); await A.press('#pipchat input[name=q], .pipmount input[name=q]','Enter'); await A.wait_for_timeout(1400)
      for q,txt,btn,route in [('who are my friends','friends','Open Friends','friends'),('who can i message','chat','Open Messages','chat'),('how do i message my group','','Open Messages','chat')]:
        await ask(q); tot+=1
        bs=await A.locator('.pcact').all_text_contents()
        if btn in [x.strip() for x in bs] or any(btn in x for x in bs):
          await A.locator('.pcact',has_text=btn).first.click(); await A.wait_for_timeout(500)
          r=await A.evaluate("route.v"); good=r==route; ok+=good; print(vp['width'],q,'->',r,'OK' if good else 'FAIL')
        else: print(vp['width'],q,'FAIL buttons',bs)
      v=await A.evaluate("typeof updateState==='function'?updateState():null"); tot+=1; ok+=(v is None); print('update banner off', v is None)
  print(f'{ok}/{tot}')
asyncio.run(main())
