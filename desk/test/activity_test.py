import asyncio
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'; ok=0; bad=0
def chk(n,c):
    global ok,bad
    print(('PASS ' if c else 'FAIL ')+n); ok+=bool(c); bad+=not c
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); errs=[]
    for w,h,tag in [(1280,820,'desk'),(390,844,'phone')]:
      pg=await (await b.new_context(viewport={'width':w,'height':h})).new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
      await pg.goto(URL); await pg.evaluate("S.settings.notify.asked=true"); await pg.click('[data-a=startempty]')
      await pg.evaluate("go({v:'activity'})"); await pg.wait_for_timeout(300)
      n=await pg.evaluate("document.querySelectorAll('.lrow[data-a=openex]').length"); chk(f'[{tag}] feed lists activity ({n})',n>3)
      await pg.screenshot(path=f'/tmp/sv/act-{tag}.png')
      await pg.fill('#act-q','xyzzy'); await pg.wait_for_timeout(200); chk(f'[{tag}] search with no match shows empty',await pg.evaluate("!!document.querySelector('.empty')"))
      chk(f'[{tag}] focus kept in search',await pg.evaluate("document.activeElement.id==='act-q'"))
      await pg.fill('#act-q',''); await pg.click('[data-a=actk][data-v=pay]'); await pg.wait_for_timeout(200)
      chk(f'[{tag}] payments filter only payments',await pg.evaluate("[...document.querySelectorAll('.lrow[data-a=openex] .s')].every(x=>x.textContent.startsWith('Payment'))"))
      await pg.click('[data-a=actk][data-v=all]'); await pg.click('[data-a=actg]:not([data-v=all])'); await pg.wait_for_timeout(200)
      chk(f'[{tag}] group filter narrows',await pg.evaluate("document.querySelectorAll('.lrow[data-a=openex]').length")<n)
      # settle all
      await pg.evaluate("go({v:'settle',g:'lake'})"); await pg.wait_for_timeout(300)
      cnt=await pg.evaluate("settlePlan(S.groups.find(g=>g.id==='lake')).length"); print('plan size',cnt)
      if cnt>1:
        await pg.click('[data-a=paidall]'); await pg.wait_for_timeout(300)
        chk(f'[{tag}] mark all paid settles group',await pg.evaluate("settlePlan(S.groups.find(g=>g.id==='lake')).length===0"))
        await pg.click('.toast [data-a], .toast button'); await pg.wait_for_timeout(300)
        chk(f'[{tag}] undo restores',await pg.evaluate("settlePlan(S.groups.find(g=>g.id==='lake')).length===%d"%cnt))
      else:
        chk(f'[{tag}] (single payment group: no mark-all button)',await pg.evaluate("!document.querySelector('[data-a=paidall]')"))
    chk('no page errors '+str(errs),not errs); print(f'{ok}/{ok+bad} passed'); await b.close()
asyncio.run(main())
