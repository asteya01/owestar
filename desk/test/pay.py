import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None))); ctx=await b.new_context(viewport={'width':1320,'height':860}); pg=await ctx.new_page()
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    opened=[]; ctx.on('page',lambda np: opened.append(np.url))
    await pg.goto('http://localhost:8765/index.html'); await pg.evaluate('S.settings.notify.asked=true'); await pg.click('[data-a=startempty]')
    await pg.evaluate("S.friends.find(f=>f.name==='Priya').pay={venmo:'@priya-n',paypal:'priyan'};S.me.pay={venmo:'@me-handle',paypal:'mepay'};save();go({v:'friend',f:S.friends.find(f=>f.name==='Priya').id})")
    await pg.click('[data-a=payfriend]'); await pg.wait_for_timeout(200); await pg.screenshot(path='shot-pay1.png')
    await pg.fill('#pm-amount','10.00'); await pg.click('[data-a=paywith][data-k=venmo]'); await pg.wait_for_timeout(800)
    print('opened:',opened[:1]); await pg.screenshot(path='shot-pay2.png')
    await pg.click('[data-a=payrecord]'); await pg.wait_for_timeout(200)
    print('priya after partial:',await pg.evaluate("friendBal(S.friends.find(f=>f.name==='Priya')).net"))
    await pg.click('[data-a=payfriend]'); await pg.click('[data-a=paymethod][data-k=cash]'); await pg.click('[data-a=payrecord]')
    print('priya after rest:',await pg.evaluate("friendBal(S.friends.find(f=>f.name==='Priya')).net"))
    await pg.evaluate("go({v:'friend',f:'f_sam'})"); await pg.click('[data-a=requestfriend]'); await pg.wait_for_timeout(200)
    print('qr present:',await pg.evaluate("!!document.querySelector('.mpanel svg rect, .mpanel svg path')"), '| msg:', (await pg.input_value('#rq-msg'))[:160].replace('\n',' / '))
    await pg.screenshot(path='shot-req.png')
    await pg.keyboard.press('Escape'); await pg.click('[data-a=recordfriend][data-dir=in]'); await pg.click('[data-a=paymethod][data-k=venmo]'); await pg.click('[data-a=payrecord]')
    print('sam after:',await pg.evaluate("friendBal(S.friends.find(f=>f.name==='Sam')).net"))
    await pg.evaluate("go({v:'owe'})"); await pg.wait_for_timeout(200); await pg.screenshot(path='shot-owe-after.png')
    # add friend flow
    await pg.evaluate("openFriendForm(null)"); await pg.fill('#fr-name','Maya Chen'); await pg.fill('#fp-cashapp','$mayac'); await pg.check('[data-fg=lake]'); await pg.click('[data-a=savefriend]'); await pg.wait_for_timeout(200)
    print('maya in lake:',await pg.evaluate("S.groups[0].members.map(m=>m.name).join(',')"), '| route', await pg.evaluate("route.v"))
    await pg.screenshot(path='shot-maya.png')
    print('ERR',errs); await b.close()
asyncio.run(main())
