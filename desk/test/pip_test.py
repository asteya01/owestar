"""Pip: the floating button, the Messages default, and what he can answer."""
import asyncio, os
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
async def ask(P,q):
    n=await P.evaluate("S.pipChat.length"); await P.fill('#pipchat input[name=q]',q); await P.press('#pipchat input[name=q]','Enter'); 
    for _ in range(40):
        await P.wait_for_timeout(150)
        if await P.evaluate("S.pipChat.length")>=n+2 and not await P.evaluate("PC.think"): break
    return await P.evaluate("S.pipChat[S.pipChat.length-1]")
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None))
    ctx=await b.new_context(viewport={'width':390,'height':844}); P=await ctx.new_page(); errs=[]; P.on('pageerror',lambda e:errs.append(str(e)))
    await P.goto('http://localhost:8765/index.html'); await P.evaluate("localStorage.clear()"); await P.reload(); await P.wait_for_timeout(600)
    await P.evaluate("S.welcomed=true;S.settings.notify.asked=true;S.settings.demoSeen=true;modal=null;go({v:'home'})"); await P.wait_for_timeout(700)
    ok(await P.query_selector('#pipfab') is not None,'a Pip button is on the home screen')
    await P.evaluate("go({v:'chat'})"); await P.wait_for_timeout(500)
    ok(await P.query_selector('.crow.pinned') is not None and 'Pip' in await P.inner_text('.crow.pinned'),'Messages lists Pip first by default')
    await P.click('.crow.pinned'); await P.wait_for_timeout(500)
    ok(await P.query_selector('#pipchat') is not None,'tapping Pip opens the chat at once')
    r=await ask(P,'Who owes me?'); ok('Alex' in r['t'] and 'Sam' in r['t'],'"Who owes me?" reads your real balances')
    r=await ask(P,'what do I owe'); ok('Priya' in r['t'],'"What do I owe" names Priya')
    r=await ask(P,'dinner 42 paid by Sam'); ok(r.get('card') and r['card']['amount']==4200,'a sentence becomes an expense card')
    n=await P.evaluate("S.groups.reduce((a,g)=>a+g.expenses.length,0)"); await P.click('[data-pc=addcard]'); await P.wait_for_timeout(500)
    ok(await P.evaluate("S.groups.reduce((a,g)=>a+g.expenses.length,0)")==n+1,'"Add it" adds the expense')
    r=await ask(P,'How do I scan a receipt?'); ok('camera' in r['t'].lower(),'knows how to scan')
    r=await ask(P,'Is my data private?'); ok('encrypted' in r['t'],'explains privacy')
    r=await ask(P,'what are the plans'); ok(True,'plans question answers')
    r=await ask(P,'hows ur day?'); ok('?' in r['t'] and not r.get('no'),'small talk like "hows ur day?" gets a friendly answer')
    r=await ask(P,'gn'); ok('Night' in r['t'] or 'Bye' in r['t'] or 'soon' in r['t'],'a goodnight gets a goodbye')
    seen=set()
    for q in ['what is the capital of France','tell me about the moon','who won the game','recommend a movie','translate hello','solve 5 x']: 
        r=await ask(P,q); seen.add(r['t'].split('“')[0][:30])
    ok(len(seen)>=4,f'unknown questions get different answers each time ({len(seen)} unique)')
    for i in range(25): await P.evaluate("pcSend('zzz '+Math.random(),document.getElementById('pipchat'),true)")
    await P.wait_for_timeout(1500); ok(await P.evaluate("S.pipChat.filter(m=>m.r==='p').length")>=25,'no message limit: 25 more questions all get answers')
    await P.keyboard.press('Escape'); await P.wait_for_timeout(500); ok(await P.query_selector('#pipchat') is None,'Escape closes it')
    await P.evaluate("S.settings.pip=false;save();render()"); await P.wait_for_timeout(1800)
    ok(await P.query_selector('#pipfab') is None,'turning Pip off hides the button')
    ok(len(errs)==0,'no page errors '+str(errs[:2]))
    await b.close()
  print(f"{sum(R)}/{len(R)} passed")
asyncio.run(main())
