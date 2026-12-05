import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None))); ctx=await b.new_context(viewport={'width':1320,'height':860}); pg=await ctx.new_page()
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    await pg.goto('http://localhost:8765/index.html'); await pg.evaluate('S.settings.notify.asked=true'); await pg.click('[data-a=startempty]')
    await pg.fill('#iq','Tacos 45 paid by Sam'); await pg.wait_for_timeout(150); await pg.screenshot(path='fx-1home.png')
    await pg.press('#iq','Enter'); await pg.wait_for_timeout(150)
    print('quickbar ->',await pg.evaluate("(e=>e.desc+' '+e.amount+' '+Object.keys(e.payers))(S.groups[0].expenses.slice(-1)[0])"))
    await pg.evaluate("go({v:'group',g:'lake'})"); await pg.wait_for_timeout(150)
    await pg.click('.lrow[data-a=explain][data-m=sam]'); await pg.wait_for_timeout(150); await pg.screenshot(path='fx-2explain.png')
    print('explain net matches:', await pg.evaluate("explainRows(G(),'sam').net===netBalances(G()).sam"))
    await pg.click('.mft [data-a=sharegroup]'); await pg.wait_for_timeout(500)
    link=await pg.evaluate("modal.link"); print('share link len',len(link), link[:60]); open('/tmp/link.txt','w').write(link)
    await pg.screenshot(path='fx-3share.png'); await pg.keyboard.press('Escape')
    # currency
    await pg.click('[data-a=add]'); await pg.fill('#f-amount','40'); await pg.fill('#f-desc','Museum tickets')
    await pg.click('[data-a=pickcur]'); await pg.click('.opt:has-text("EUR")'); await pg.wait_for_timeout(300)
    await pg.fill('#f-rate','1.1'); await pg.wait_for_timeout(100); await pg.screenshot(path='fx-4currency.png')
    await pg.click('[data-a=saveex]'); await pg.wait_for_timeout(150)
    print('foreign ->',await pg.evaluate("(e=>[e.desc,e.amount,e.origCur,e.origAmount,e.rate].join(' '))(G().expenses.slice(-1)[0])"))
    # trip mode
    await pg.evaluate("document.querySelector('[data-a=gmenu]').click()"); await pg.click('.opt:has-text("Edit group")'); await pg.wait_for_timeout(200)
    await pg.check('#g-trip'); await pg.wait_for_timeout(100)
    await pg.evaluate("form.start=isoDay(Date.now()-6*864e5);form.end=isoDay(Date.now()+1*864e5);render()")
    await pg.fill('[data-p="0"]','Temp Person'); await pg.screenshot(path='fx-5edit.png')
    await pg.click('[data-a=savegroup]'); await pg.wait_for_timeout(200); await pg.screenshot(path='fx-6trip.png')
    print('trip headers:', await pg.evaluate("[...document.querySelectorAll('.mhead')].map(x=>x.textContent).join(' | ')"))
    await pg.evaluate("document.querySelector('[data-a=gmenu]').click()"); await pg.click('.opt:has-text("Edit group")'); await pg.wait_for_timeout(200)
    await pg.click('[data-a=rmmember]'); await pg.wait_for_timeout(100)
    print('members after remove:', await pg.evaluate("S.groups[0].members.map(m=>m.name).join(',')"))
    print('ERR',errs); await b.close()
asyncio.run(main())
