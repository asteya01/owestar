import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None))); pg=await (await b.new_context(viewport={'width':1320,'height':860})).new_page()
    await pg.goto('http://localhost:8765/index.html'); await pg.click('[data-a=startempty]')
    await pg.evaluate("S.me.pay={venmo:'@me-handle',paypal:'mepay'};save();go({v:'friend',f:'f_sam'})")
    await pg.click('[data-a=requestfriend]')
    for t in (100,1500,6000):
      await pg.wait_for_timeout(t); print(t, await pg.evaluate("modal&&modal.kind"))
    await pg.screenshot(path='shot-req.png'); await b.close()
asyncio.run(main())
