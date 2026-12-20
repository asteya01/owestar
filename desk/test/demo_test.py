"""The demo: new installs start empty, the demo shows made-up data without saving it, then setup is real."""
import asyncio, json
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None))); errs=[]
    for w,h,tag in [(1280,860,'d'),(390,844,'m')]:
      A=await b.new_page(viewport={'width':w,'height':h},device_scale_factor=2 if tag=='m' else 1); A.on('pageerror',lambda e:errs.append(str(e)))
      await A.add_init_script("window.__REAL_START=true")
      await A.goto('http://localhost:8765/index.html'); await A.evaluate("localStorage.clear()"); await A.reload(); await A.wait_for_timeout(600)
      ok(await A.evaluate("S.groups.length===0 && S.friends.length===0 && (S.bills||[]).length===0"),f'[{tag}] a new install has no made-up groups, friends or bills')
      await A.click('.welcome [data-a=start]'); await A.wait_for_timeout(700)
      ok(await A.evaluate("DEMO.on && S.groups.some(g=>g.id==='lake')") and await A.locator('.demo-card').count()==1,f'[{tag}] Get started plays the demo with sample data')
      ok(await A.evaluate("localStorage.getItem('owestar.app.v1')===null || !JSON.parse(localStorage.getItem('owestar.app.v1')).groups.length"),f'[{tag}] the demo data is never saved')
      await A.screenshot(path=f'/tmp/t/demo-{tag}0.png')
      routes=[]
      for i in range(7):
        routes.append(await A.evaluate("route.v")); spot=await A.evaluate("getComputedStyle(document.querySelector('.demo-spot')).opacity")
        if tag=='d' or i in (1,2,4): await A.screenshot(path=f'/tmp/t/demo-{tag}{i}.png')
        if spot!='1': print('  (no spotlight on step',i,routes[-1],')')
        await A.click('.demo-card [data-d=next]'); await A.wait_for_timeout(650)
      ok(routes==['home','group','group','owe','rent','total','friends'],f'[{tag}] the demo walks through home, a group, quick add, settling, bills and insights {routes}')
      ok('Now make it yours' in await A.text_content('.demo-card'),f'[{tag}] it ends by handing over'); await A.screenshot(path=f'/tmp/t/demo-{tag}end.png')
      await A.click('.demo-card [data-d=mine]'); await A.wait_for_timeout(700)
      ok(not await A.evaluate("DEMO.on") and await A.evaluate("S.groups.length===0 && S.friends.length===0 && !S.demoMode && S.welcomed"),f'[{tag}] after the demo the made-up data is gone')
      ok(await A.locator('.card.setup .setup-list li').count()==7 and await A.locator('.demo-layer').count()==0,f'[{tag}] the setup checklist is there instead')
      await A.screenshot(path=f'/tmp/t/demo-{tag}setup.png', full_page=False)
      saved=json.loads(await A.evaluate("localStorage.getItem('owestar.app.v1')"))
      ok(saved['welcomed'] and not saved['groups'] and 'demoMode' not in saved,f'[{tag}] what is saved is the real, empty account')
      if tag=='d':
        # do the setup for real
        await A.click('.setup-list [data-a=setupname]'); await A.wait_for_timeout(500); await A.fill('#s-myname','Jamie'); await A.dispatch_event('#s-myname','input'); await A.wait_for_timeout(200)
        await A.evaluate("go({v:'home'})"); await A.wait_for_timeout(300)
        ok(await A.locator('.setup-list li.done').count()==1,'adding your name ticks it off')
        await A.click('.setup-list [data-a=newgroup]'); await A.wait_for_timeout(400); ok(await A.evaluate("route.v")=='newgroup','make your first group opens New group')
        await A.evaluate("go({v:'home'})"); await A.click('.setup-list [data-a=setuphide]') if False else None
        await A.click('[data-a=setuphide]'); await A.wait_for_timeout(300); ok(await A.locator('.card.setup').count()==0,'setup can be hidden')
        await A.evaluate("toast=null;go({v:'settings'})"); await A.wait_for_timeout(300); ok(await A.locator('[data-a=setupshow]').count()==1 and await A.locator('[data-a=demostart]').count()==1,'Settings can bring setup back and replay the demo')
        # replay from settings doesn't touch real data
        await A.evaluate("S.me.name='Jamie';save()"); await A.click('[data-a=demostart]'); await A.wait_for_timeout(500)
        ok(await A.evaluate("DEMO.on && S.groups.length===2"),'the demo replays from Settings')
        await A.click('.demo-pill [data-d=skip]'); await A.wait_for_timeout(500)
        ok(await A.evaluate("!DEMO.on && S.groups.length===0 && S.me.name==='Jamie'"),'leaving it puts your real data back untouched')
        # an older install that only ever had the untouched sample data starts fresh, with the welcome and the demo
        D=await b.new_page(viewport={'width':1280,'height':860}); D.on('pageerror',lambda e:errs.append(str(e)))
        await D.goto('http://localhost:8765/index.html'); await D.evaluate("localStorage.clear()"); await D.reload(); await D.wait_for_timeout(300)
        await D.evaluate("S.welcomed=true;delete S.settings.demoV;localStorage.setItem(KEY,JSON.stringify(S))")
        await D.evaluate("window.__REAL_START=true"); await D.add_init_script("window.__REAL_START=true"); await D.reload(); await D.wait_for_timeout(500)
        ok(await D.evaluate("route.v==='welcome' && S.groups.length===0"),'someone who only had the old sample data sees the welcome and demo again')
        await D.click('.welcome [data-a=start]'); await D.wait_for_timeout(600); ok(await D.evaluate("DEMO.on"),'and Get started plays the demo for them')
        # an older install with the sample data gets a one-tap cleanup with undo
        C=await b.new_page(viewport={'width':1280,'height':860}); C.on('pageerror',lambda e:errs.append(str(e)))
        await C.goto('http://localhost:8765/index.html'); await C.evaluate("localStorage.clear()"); await C.reload(); await C.wait_for_timeout(400)
        await C.evaluate("S.welcomed=true;S.groups[0].expenses.push({...S.groups[0].expenses[0],id:'mine1',desc:'My real taxi'});save();go({v:'home'})"); await C.wait_for_timeout(300)
        ok(await C.locator('.card.setup.sample').count()==1 and await C.locator('.card.setup.sample [data-a=demostart]').count()==1,'people who added their own things to the sample groups are asked instead, and can watch the demo')
        await C.screenshot(path='/tmp/t/demo-sample.png')
        await C.click('[data-a=sampleremove]'); await C.wait_for_timeout(400)
        ok(await C.evaluate("S.groups.length===0 && S.friends.length===0"),'Remove sample data clears Sam, Alex, Priya, Jordan and their groups')
        await C.click('.toast [data-a=toastundo], .toast button'); await C.wait_for_timeout(400)
        ok(await C.evaluate("S.groups.length===2"),'and it can be undone')
    ok(not errs,'no page errors '+str(errs[:3]))
    await b.close()
  print(f'{sum(R)}/{len(R)} passed')
asyncio.run(main())
