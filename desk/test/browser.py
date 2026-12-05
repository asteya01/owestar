import asyncio, sys
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None)),args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    errs=[]
    for w,h,style,mode,tag in [(1280,820,'material','light','win'),(1280,820,'glass','dark','mac'),(420,860,'glass','light','phone'),(420,860,'material','dark','android')]:
      ctx=await b.new_context(viewport={'width':w,'height':h},permissions=['camera'])
      pg=await ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
      await pg.goto(URL); await pg.evaluate('S.settings.notify.asked=true'); await pg.evaluate(f"S.settings.style='{style}';S.settings.mode='{mode}';save();render()")
      await pg.screenshot(path=f'shot-{tag}-0welcome.png')
      await pg.click('[data-a=startempty]'); await pg.wait_for_timeout(300); await pg.screenshot(path=f'shot-{tag}-1home.png')
      if tag in('win','mac'):
        for v in ['rent','owe','total','settings']:
          await pg.evaluate(f"go({{v:'{v}'}})"); await pg.wait_for_timeout(200); await pg.screenshot(path=f'shot-{tag}-2{v}.png')
        await pg.evaluate("go({v:'group',g:'lake'})"); await pg.wait_for_timeout(200); await pg.screenshot(path=f'shot-{tag}-3group.png')
        await pg.click('[data-a=add]'); await pg.fill('#f-amount','42'); await pg.fill('#f-desc','ChatGPT Plus'); await pg.wait_for_timeout(200); await pg.screenshot(path=f'shot-{tag}-4add.png')
        await pg.keyboard.press('Control+k'); await pg.fill('#qa','Uber 32 paid by Alex'); await pg.wait_for_timeout(200); await pg.screenshot(path=f'shot-{tag}-5quick.png')
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        print(tag,'quick add ->', await pg.evaluate("S.groups[0].expenses.slice(-1)[0].desc+' '+S.groups[0].expenses.slice(-1)[0].amount+' '+Object.keys(S.groups[0].expenses.slice(-1)[0].payers)"))
      await ctx.close()
    # scanner flow: permission -> fake camera -> upload synthetic receipt -> OCR -> assign -> save
    ctx=await b.new_context(viewport={'width':1280,'height':900},permissions=['camera']); pg=await ctx.new_page()
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    await pg.goto(URL); await pg.evaluate('S.settings.notify.asked=true'); await pg.click('[data-a=startempty]'); await pg.evaluate("go({v:'group',g:'lake'})")
    await pg.keyboard.press('Control+s'); await pg.wait_for_timeout(300); await pg.screenshot(path='shot-scan-1perm.png')
    await pg.click('[data-a=scallow]'); await pg.wait_for_timeout(1500); await pg.screenshot(path='shot-scan-2camera.png')
    print('camera live:', await pg.evaluate("!!(SC.stream && SC.stream.active)"))
    await pg.set_input_files('#sc-file','receipt.png'); 
    
    for _ in range(240):
      st=await pg.evaluate("SC?SC.step+' '+SC.status+' '+Math.round(SC.progress*100):'none'")
      if st.startswith('review'): break
      if _%10==0: print('  ',st)
      await pg.wait_for_timeout(500); await pg.wait_for_timeout(300)
    print('camera stopped after capture:', await pg.evaluate("!SC.stream"))
    print('parsed:', await pg.evaluate("JSON.stringify({m:SC.result.merchant,items:SC.result.items.map(i=>i.name+'='+i.price),tax:SC.result.tax,tip:SC.result.tip,total:SC.result.total})"))
    await pg.screenshot(path='shot-scan-3review.png',full_page=True)
    await pg.fill('#sc-assign','Sam had the burger, Alex and I shared the wine, everyone split the fries, I had the pasta')
    await pg.click('[data-a=scauto]'); await pg.wait_for_timeout(300)
    print('assigned:', await pg.evaluate("SC.result.items.map(i=>i.name+':'+i.who.join('+')).join(' | ')"), '|', await pg.evaluate("SC.note"))
    await pg.evaluate("document.querySelector('.body').scrollTop=9999"); await pg.wait_for_timeout(200); await pg.screenshot(path='shot-scan-4split.png')
    await pg.click('[data-a=scsave]'); await pg.wait_for_timeout(400); await pg.screenshot(path='shot-scan-5confirm.png')
    await pg.click('[data-a=saveex]'); await pg.wait_for_timeout(300)
    e=await pg.evaluate("JSON.stringify((({desc,amount,values,cat,items})=>({desc,amount,values,cat,n:items&&items.length}))(G().expenses.slice(-1)[0]))"); print('saved:',e)
    await pg.screenshot(path='shot-scan-6saved.png')
    # denied path
    ctx2=await b.new_context(viewport={'width':900,'height':800}); pg2=await ctx2.new_page()
    await pg2.goto(URL); await pg2.click('[data-a=startempty]'); await pg2.evaluate("startScan()")
    await pg2.evaluate("void (navigator.mediaDevices.getUserMedia=()=>Promise.reject(Object.assign(new Error('Permission denied'),{name:'NotAllowedError'})))")
    await pg2.click('[data-a=scallow]'); await pg2.wait_for_timeout(300); await pg2.screenshot(path='shot-scan-denied.png')
    print('ERRORS:',errs[:10])
    await b.close()
asyncio.run(main())
