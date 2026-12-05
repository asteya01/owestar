import asyncio
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None))); errs=[]
    A=await b.new_page(viewport={'width':1440,'height':900}, user_agent='Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 Chrome/126 Safari/537.36')
    A.on('pageerror',lambda e:errs.append(str(e))); A.on('console',lambda m: m.type=='error' and errs.append(m.text))
    await A.goto('http://localhost:8790/index.html'); await A.wait_for_timeout(1000)
    async def to(sel, off=0): y=await A.evaluate(f"document.querySelector('{sel}').getBoundingClientRect().top+scrollY"); await A.evaluate(f"scrollTo(0,{y+off})"); await A.wait_for_timeout(900)
    await to('#try',120)
    ok(await A.text_content('#ttot')=='$99.36','$84.20 with 18% tip is $99.36')
    await A.fill('#ta','84/3'); await A.wait_for_timeout(450)
    ok('= $28.00' in await A.text_content('#tah') and await A.text_content('#ttot')=='$33.04','a sum in the amount works out ($28 + 18% = $33.04)')
    await A.fill('#ta','100'); await A.evaluate("document.getElementById('tt').value=0;document.getElementById('tt').dispatchEvent(new Event('input'))"); await A.wait_for_timeout(450)
    shares=await A.evaluate("[...document.querySelectorAll('.trow b')].map(b=>b.textContent)"); ok(shares==['$25.00']*4,f'$100 between 4 is $25 each {shares}')
    await A.fill('#ta','10'); await A.evaluate("document.getElementById('tt').dispatchEvent(new Event('input'))"); await A.wait_for_timeout(100)
    await A.locator('#tp button').nth(3).click(); await A.wait_for_timeout(450)
    shares=await A.evaluate("[...document.querySelectorAll('.trow b')].map(b=>b.textContent)"); ok(sorted(shares)==['$3.33','$3.33','$3.34'],f'$10 between 3 adds up to the cent {shares}')
    await A.fill('#tn','Maya'); await A.keyboard.press('Enter'); await A.wait_for_timeout(400)
    ok(await A.locator('.trow').count()==4 and 'Maya' in await A.text_content('#trows'),'adding a friend splits with them too')
    await A.locator('#tpy button',has_text='Sam').click(); await A.wait_for_timeout(300)
    ok('pays Sam back' in await A.text_content('#trows') and 'Sam is square' in await A.text_content('#tsum'),'choosing who paid changes who gets paid back')
    await A.screenshot(path='/tmp/t/lp-try.png')
    await A.click('#tsq'); await A.wait_for_timeout(900); ok(await A.locator('#tsquare.on').count()==1,'Settle up shows the square'); await A.screenshot(path='/tmp/t/lp-sq.png')
    await to('#steps',0); await A.wait_for_timeout(800); ok(await A.locator('.steps.drawn').count()==1,'the steps path draws itself')
    await to('#tour',1400); ok(await A.locator('.tch.on').count()==2,'each tour screen gets two call-outs'); await A.screenshot(path='/tmp/t/lp-tour.png')
    await to('#privacy',100); await A.wait_for_timeout(1400); ok('Your data lives on your device' in await A.text_content('#privacy'),'privacy headings decrypt back to real words')
    await to('#pricing',0); m=[await x.text_content() for x in await A.locator('.proprice').all()]
    await A.locator('.billing button[data-bill=y]').click(); await A.wait_for_timeout(400); y=[await x.text_content() for x in await A.locator('.proprice').all()]
    ok(m==['$1.25','$2.08'] and y==['$15','$24.99'] and await A.text_content('.plan.dark .proper')=='a year','prices show per month ($1.25 / $2.08) and per year ($15 / $24.99)'); await A.screenshot(path='/tmp/t/lp-price.png')
    await to('#platforms',0); ok(await A.locator('.plat.mine .mytag').count()==1,'your device (Linux here) is marked')
    await to('#faq',0); d=A.locator('.faq details').first; await d.locator('summary').click(); await A.wait_for_timeout(400); ok(await d.evaluate("d=>d.open"),'FAQ answers open'); await d.locator('summary').click(); await A.wait_for_timeout(400); ok(not await d.evaluate("d=>d.open"),'and close')
    ok(not errs,f'no errors {errs[:3]}')
    M=await b.new_page(viewport={'width':390,'height':844}); M.on('pageerror',lambda e:errs.append('m:'+str(e)))
    await M.goto('http://localhost:8790/index.html'); await M.wait_for_timeout(800)
    for sel,off in [('#try',80),('#tour',900)]:
      y=await M.evaluate(f"document.querySelector('{sel}').getBoundingClientRect().top+scrollY"); await M.evaluate(f"scrollTo(0,{y+off})"); await M.wait_for_timeout(900); await M.screenshot(path=f'/tmp/t/lpm-{sel[1:]}.png')
    ow=await M.evaluate("document.documentElement.scrollWidth"); ok(ow<=391,f'no sideways scrolling on phones ({ow})')
    print(f'{sum(R)}/{len(R)} passed', errs[:3]); await b.close()
asyncio.run(main())
