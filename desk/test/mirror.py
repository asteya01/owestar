import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None)),args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    ctx=await b.new_context(viewport={'width':1280,'height':860},permissions=['camera']); pg=await ctx.new_page()
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8765/index.html'); await pg.click('[data-a=startempty]'); await pg.evaluate("startScan()"); await pg.click('[data-a=scallow]'); await pg.wait_for_timeout(1500)
    await pg.keyboard.press('m'); await pg.wait_for_timeout(700)
    print('mirrored:', await pg.evaluate("S.settings.camMirror"), await pg.evaluate("document.getElementById('sc-video').className"), 'stream still live:', await pg.evaluate("!!(SC.stream&&SC.stream.active)"))
    await pg.screenshot(path='mirror.png')
    # capture: compare first pixel column of capture vs. video to prove the photo is flipped too
    print('ERR',errs); await b.close()
asyncio.run(main())
