"""Pay links: the right link opens with the amount filled in, and recording the payment is one tap afterwards."""
import asyncio, os
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None))
    ctx=await b.new_context(viewport={'width':390,'height':844}); P=await ctx.new_page(); errs=[]; P.on('pageerror',lambda e:errs.append(str(e)))
    await P.add_init_script("window.open=function(u){(window.__opened=window.__opened||[]).push(u);return {}}")
    await P.goto('http://localhost:8765/index.html'); await P.evaluate("localStorage.clear()"); await P.reload()
    await P.click('[data-a=startempty]'); await P.evaluate("S.settings.notify.asked=true;modal=null;render()")
    await P.evaluate("const f=S.friends.find(x=>x.name==='Priya');f.pay={venmo:'https://venmo.com/u/priya-k',paypal:'priyak',cashapp:'$priyak'};save();payModalFor(f,'out')"); await P.wait_for_timeout(600)
    owe=await P.evaluate("modal.total"); ok(owe>0,'Priya is owed money, so a pay sheet opens')
    for k,exp in [('venmo','venmo.com/priya-k?txn=pay&amount='),('paypal','paypal.me/priyak/'),('cashapp','cash.app/$priyak/')]:
        await P.evaluate("modal.step='choose';render()"); await P.wait_for_timeout(200)
        await P.evaluate("window.__opened=[]"); await P.click(f'[data-a=paywith][data-k={k}]'); await P.wait_for_timeout(300)
        u=(await P.evaluate("window.__opened||[]")); amt=f"{owe/100:.2f}"
        ok(u and exp in u[0] and amt in u[0], f'{k}: opens {u[0] if u else None}')
    ok(await P.evaluate("modal.step")=='confirm','coming back asks "Did the payment go through?"')
    before=await P.evaluate("S.groups.reduce((n,g)=>n+g.expenses.filter(e=>e.settle).length,0)")
    await P.click('[data-a=payrecord]'); await P.wait_for_timeout(800)
    after=await P.evaluate("S.groups.reduce((n,g)=>n+g.expenses.filter(e=>e.settle).length,0)")
    ok(after>before,'one tap records the payment')
    ok(await P.evaluate("friendBal(S.friends.find(x=>x.name==='Priya')).net")==0,'the balance with Priya is square')
    ok(not errs,'no page errors '+str(errs[:2]))
    await b.close()
  print(f"{sum(R)}/{len(R)} passed")
asyncio.run(main())
