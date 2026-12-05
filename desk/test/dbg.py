import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None)))
    pg=await b.new_page(); await pg.goto('http://localhost:8765/index.html')
    print(await pg.evaluate("""JSON.stringify(splitItemized([{price:1500,who:['sam']},{price:1800,who:['you','sam','alex']},{price:3000,who:['you','alex']},{price:600,who:['you','sam','alex']}],{tax:552,tip:1242,fees:0,discount:0},8694))"""))
    try: await pg.evaluate("navigator.mediaDevices.getUserMedia=()=>Promise.reject(1)")
    except Exception as e: print(str(e)[:400])
    await b.close()
asyncio.run(main())
