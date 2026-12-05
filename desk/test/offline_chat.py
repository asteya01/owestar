import asyncio
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'; SRV='http://127.0.0.1:8787'
async def device(b):
    ctx=await b.new_context(viewport={'width':1200,'height':820}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(URL); await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.click('[data-a=startempty]'); await pg.evaluate("S.settings.notify.asked=true;save()")
    return ctx,pg,errs
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None)))
    ca,A,ea=await device(b); cb,B,eb=await device(b)
    await A.evaluate("go({v:'chat'})"); await A.fill('#cs-name','Jamie'); await A.fill('#cs-url',SRV); await A.click('[data-a=savechatserver]'); await A.wait_for_timeout(500)
    await A.click('[data-a=newchat]'); await A.click('.opt:has-text("Group chat for Lake trip")'); await A.wait_for_timeout(900)
    inv=await A.evaluate("inviteFor(S.chats[0]).web"); await A.keyboard.press('Escape')
    await B.evaluate("go({v:'chat'})"); await B.fill('#cs-name','Sam'); await B.fill('#cs-url',inv); await B.click('[data-a=savechatserver]'); await B.wait_for_timeout(1500)
    # A goes offline and sends
    await ca.set_offline(True); await A.evaluate("dispatchEvent(new Event('offline')); Object.values(CONN).forEach(c=>c.ws&&c.ws.close())"); await A.wait_for_timeout(600)
    await A.evaluate("go({v:'chat',c:S.chats[0].id})"); await A.wait_for_timeout(200)
    await A.fill('#cm','Sent from the tunnel'); await A.press('#cm','Enter'); await A.wait_for_timeout(600)
    t=await A.evaluate("document.body.innerText"); print('waiting shown:', 'waiting to send' in t, '| outbox:', await A.evaluate("S.chats[0].outbox.length"))
    await A.screenshot(path='/tmp/r-chatoffline.png')
    await ca.set_offline(False); await A.evaluate("dispatchEvent(new Event('online'))"); await A.wait_for_timeout(2500)
    got=await B.evaluate("S.chats[0].msgs.some(m=>m.p.text==='Sent from the tunnel')"); print('B received after reconnect:', got, '| A outbox:', await A.evaluate("S.chats[0].outbox.length"))
    n=await B.evaluate("S.chats[0].msgs.filter(m=>m.p.text==='Sent from the tunnel').length"); print('no duplicates:', n==1)
    print('errors', ea, eb)
    await b.close()
asyncio.run(main())
