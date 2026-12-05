"""Messaging torture test: three people in one encrypted group chat on a local Owestar server."""
import asyncio, subprocess, time, os, json
from playwright.async_api import async_playwright
URL = 'http://localhost:8765/index.html'; SRV = 'http://127.0.0.1:8787'
RESULTS = []
def ok(c, msg): RESULTS.append(c); print(('PASS ' if c else 'FAIL ') + msg)

async def device(b, name, w=1280):
    ctx = await b.new_context(viewport={'width': w, 'height': 860})
    pg = await ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.goto(URL); await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(300)
    await pg.click('[data-a=startempty]')
    await pg.evaluate(f"S.settings.notify.asked=true; S.me.name='{name}'; S.settings.chatServer='{SRV}'; save()")
    pg.ctx = ctx; pg.name = name
    return pg

async def texts(pg): return await pg.evaluate("S.chats[0].msgs.filter(m=>m.p.k==='text').map(m=>m.p.text)")
async def settle(*pgs, ms=1500):
    for p in pgs: await p.wait_for_timeout(ms // len(pgs))

async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None)))
    A = await device(b, 'Jamie'); B = await device(b, 'Sam'); C = await device(b, 'Priya')
    await A.evaluate("newChat({name: S.groups[0].name, gid: S.groups[0].id})"); await A.wait_for_timeout(800)
    inv = await A.evaluate("inviteFor(S.chats[0]).web")
    for X in (B, C): await X.evaluate(f"joinInvite({json.dumps(inv)})"); await X.wait_for_timeout(1200)
    await A.evaluate("go({v:'chat', c:S.chats[0].id})"); await B.evaluate("go({v:'chat', c:S.chats[0].id})"); await C.evaluate("go({v:'home'})")
    await settle(A, B, C)

    # 1. burst: 60 messages fast from A
    await A.evaluate("(async()=>{const c=S.chats[0]; for(let i=0;i<60;i++) await sendChat(c,{k:'text',text:'burst '+i});})()")
    await settle(A, B, C, ms=6000)
    for X in (B, C):
        t = [x for x in await texts(X) if x.startswith('burst')]
        ok(t == [f'burst {i}' for i in range(60)], f'{X.name} got all 60 burst messages, in order, no duplicates ({len(t)})')
    ok(await A.evaluate("S.chats[0].outbox.length") == 0, 'sender outbox empty after burst')

    # 2. simultaneous sends -> same order everywhere
    await asyncio.gather(*[X.evaluate(f"(async()=>{{for(let i=0;i<10;i++) await sendChat(S.chats[0],{{k:'text',text:'{X.name} '+i}})}})()") for X in (A, B, C)])
    await settle(A, B, C, ms=4000)
    orders = [await X.evaluate("S.chats[0].msgs.map(m=>m.id).join()") for X in (A, B, C)]
    ok(orders[0] == orders[1] == orders[2], 'all three devices show the same message order after simultaneous sending')

    # 3. C offline while 620 messages are sent (more than one history page)
    await C.ctx.set_offline(True); await C.evaluate("dispatchEvent(new Event('offline')); Object.values(CONN).forEach(x=>x.ws&&x.ws.close())"); await C.wait_for_timeout(500)
    await A.evaluate("(async()=>{const c=S.chats[0]; for(let i=0;i<620;i++){ await sendChat(c,{k:'text',text:'long '+i}); if(i%110==109) await new Promise(r=>setTimeout(r,10500)); }})()")
    for _ in range(40):
        await A.wait_for_timeout(5000)
        if await A.evaluate("S.chats[0].outbox.length==0 && S.chats[0].msgs.filter(m=>m.p.text&&m.p.text.startsWith('long ')).length==620"): break
    ok(await A.evaluate("S.chats[0].outbox.length") == 0, 'flood limit respected: all 620 eventually delivered by the sender')
    await C.ctx.set_offline(False); await C.evaluate("dispatchEvent(new Event('online'))"); await C.wait_for_timeout(6000)
    lt = [x for x in await texts(C) if x.startswith('long ')]
    ok(lt == [f'long {i}' for i in range(620)], f'C caught up on all 620 missed messages across history pages ({len(lt)})')
    ok(await C.evaluate("S.chats[0].unread") >= 620, 'C sees them as unread')

    # 4. reply
    await B.evaluate("chatStick=true; render()"); await B.wait_for_timeout(300)
    target = await B.evaluate("S.chats[0].msgs.find(m=>m.p.text==='burst 5').id")
    await B.evaluate(f"chatClick('msgmenu',{{dataset:{{id:'{target}'}}}})"); await B.wait_for_timeout(200)
    await B.click('.opt:has-text("Reply")'); await B.wait_for_timeout(200)
    await B.fill('#cm', 'Replying to burst five'); await B.press('#cm', 'Enter'); await B.wait_for_timeout(1500)
    re = await A.evaluate("(S.chats[0].msgs.find(m=>m.p.text==='Replying to burst five')||{p:{}}).p.re")
    ok(bool(re) and re['id'] == target and re['s'] == 'burst 5', f'reply carries the quoted message: {re}')
    await A.evaluate("chatStick=true; render()"); await A.wait_for_timeout(300)
    ok(await A.locator('.bub-re:has-text("burst 5")').count() >= 1, 'quoted message shows above the reply')
    await A.screenshot(path='/tmp/m-reply.png')

    # 5. edit, including for someone offline
    await C.ctx.set_offline(True); await C.evaluate("dispatchEvent(new Event('offline')); Object.values(CONN).forEach(x=>x.ws&&x.ws.close())")
    await A.evaluate("sendChat(S.chats[0],{k:'text',text:'Dinner at 7?'})"); await A.wait_for_timeout(1200)
    mid = await A.evaluate("S.chats[0].msgs.find(m=>m.p.text==='Dinner at 7?').id")
    await A.evaluate("chatStick=true; render()"); await A.wait_for_timeout(200)
    await A.click('#cm'); await A.press('#cm', 'ArrowUp'); await A.wait_for_timeout(200)
    ok(await A.evaluate("!!EDIT[S.chats[0].id]"), 'Up arrow in an empty box starts editing your last message')
    await A.fill('#cm', 'Dinner at 8?'); await A.press('#cm', 'Enter'); await A.wait_for_timeout(1500)
    ok(await B.evaluate(f"(m=>m&&m.p.text+'|'+!!m.edited)(S.chats[0].msgs.find(m=>m.id==='{mid}'))") == 'Dinner at 8?|true', 'B sees the edit, marked edited')
    # 6. delete for everyone, while C is still offline (C got neither yet)
    await A.evaluate("sendChat(S.chats[0],{k:'text',text:'oops wrong chat'})"); await A.wait_for_timeout(1200)
    did = await A.evaluate("S.chats[0].msgs.find(m=>m.p.text==='oops wrong chat').id")
    ok(await B.evaluate(f"S.chats[0].msgs.some(m=>m.id==='{did}')"), 'B received the message before it was deleted')
    await A.evaluate(f"deleteForEveryone(S.chats[0], S.chats[0].msgs.find(m=>m.id==='{did}'))"); await A.wait_for_timeout(1500)
    ok(not await B.evaluate(f"S.chats[0].msgs.some(m=>m.id==='{did}')"), 'deleted for everyone: gone on B')
    await C.ctx.set_offline(False); await C.evaluate("dispatchEvent(new Event('online'))"); await C.wait_for_timeout(3000)
    ok(await C.evaluate(f"(m=>m&&m.p.text)(S.chats[0].msgs.find(m=>m.id==='{mid}'))") == 'Dinner at 8?', 'C, offline during the edit, gets the edited text')
    ok(not await C.evaluate(f"S.chats[0].msgs.some(m=>m.id==='{did}')"), 'C, offline during the delete, never shows the deleted message')

    # 7. forged delete: B tries to delete A's message
    victim = await A.evaluate("S.chats[0].msgs.find(m=>m.p.text==='burst 10').id")
    await B.evaluate(f"CONN[S.chats[0].id].ws.send(JSON.stringify({{t:'del',id:'{victim}'}}))"); await B.wait_for_timeout(1200)
    ok(await C.evaluate(f"S.chats[0].msgs.some(m=>m.id==='{victim}')") and await A.evaluate(f"S.chats[0].msgs.some(m=>m.id==='{victim}')"), "someone else can't delete your messages")

    # 8. +1 toggles
    await C.evaluate("go({v:'chat',c:S.chats[0].id})"); pid = await A.evaluate("S.chats[0].msgs.find(m=>m.p.text==='burst 1').id")
    for X in (B, C, B, B): await X.evaluate(f"chatClick('plus1',{{dataset:{{id:'{pid}'}}}})"); await X.wait_for_timeout(500)
    await settle(A, B, C, ms=1500)
    counts = [await X.evaluate(f"Object.keys(S.chats[0].msgs.find(m=>m.id==='{pid}').plus||{{}}).length") for X in (A, B, C)]
    ok(counts == [2, 2, 2], f'+1 counts agree everywhere after on/off/on: {counts}')
    ok(await A.evaluate("S.chats[0].msgs.every(m=>m.p.k!=='plus')"), '+1s are not stored as messages')

    # 9. poll
    await A.evaluate("sendChat(S.chats[0],{k:'poll',q:'Where for dinner?',opts:['Tacos','Sushi','Pizza']})"); await A.wait_for_timeout(1500)
    pl = await A.evaluate("S.chats[0].msgs.find(m=>m.p.k==='poll').id")
    await B.evaluate(f"chatClick('vote',{{dataset:{{id:'{pl}',i:'1'}}}})"); await C.evaluate(f"chatClick('vote',{{dataset:{{id:'{pl}',i:'0'}}}})")
    await A.evaluate(f"chatClick('vote',{{dataset:{{id:'{pl}',i:'1'}}}})"); await C.wait_for_timeout(600)
    await C.evaluate(f"chatClick('vote',{{dataset:{{id:'{pl}',i:'1'}}}})"); await settle(A, B, C, ms=2000)
    tallies = [await X.evaluate(f"JSON.stringify(Object.values(S.chats[0].msgs.find(m=>m.id==='{pl}').votes||{{}}).sort())") for X in (A, B, C)]
    ok(tallies[0] == tallies[1] == tallies[2] == '[1,1,1]', f'poll votes (with a changed vote) agree everywhere: {tallies}')
    await A.evaluate("chatStick=true; render()"); await A.wait_for_timeout(300); await A.screenshot(path='/tmp/m-poll.png')

    # 10. photo
    await A.set_input_files('#cphoto', '/tmp/test-photo.jpg'); await A.wait_for_timeout(2500)
    await B.evaluate("chatStick=true; render()"); await B.wait_for_timeout(1200)
    ok(await B.evaluate("S.chats[0].msgs.some(m=>m.p.k==='photo' && m.p.w===1200 || m.p.k==='photo' && m.p.w>0)"), 'photo arrives with its size')
    ok(await B.evaluate("(()=>{const i=[...document.querySelectorAll('.photo img')].pop(); return !!(i && i.src.startsWith('data:image') && i.naturalWidth>0)})()"), 'photo is displayed on the other device')
    await B.screenshot(path='/tmp/m-photo.png')
    phid = await B.evaluate("[...S.chats[0].msgs].reverse().find(m=>m.p.k==='photo').id")
    await B.evaluate(f"chatClick('photoview',{{dataset:{{id:'{phid}'}}}})"); await B.wait_for_timeout(500)
    ok(await B.locator('.lbx img').count() == 1, 'photo opens full size'); await B.screenshot(path='/tmp/m-lightbox.png'); await B.keyboard.press('Escape')

    # 11. reading older messages isn't interrupted
    await B.evaluate("document.getElementById('cmsgs').scrollTop=0"); await B.wait_for_timeout(300)
    await A.evaluate("sendChat(S.chats[0],{k:'text',text:'are you there?'})"); await B.wait_for_timeout(1500)
    st = await B.evaluate("[document.getElementById('cmsgs').scrollTop, !!document.querySelector('.cjump')]")
    ok(st[0] < 50 and st[1], f'scroll position kept and a "new message" button appears instead: {st}')
    await B.screenshot(path='/tmp/m-newbelow.png')
    await B.click('.cjump'); await B.wait_for_timeout(400)
    ok(await B.evaluate("(b=>b.scrollHeight-b.scrollTop-b.clientHeight<100)(document.getElementById('cmsgs'))"), 'button jumps to the newest message')

    # 12. search
    await B.evaluate("chatClick('convsearch',{dataset:{}})"); await B.wait_for_timeout(200)
    await B.fill('#cfind', 'dinner'); await B.wait_for_timeout(400)
    n = await B.locator('#cmsgs .bub-row').count()
    ok(n >= 2 and await B.locator('mark').count() >= 1, f'search finds and highlights matches ({n})'); await B.screenshot(path='/tmp/m-search.png')
    await B.evaluate("chatClick('convsearch',{dataset:{}})")

    # 13. rename (used to use prompt(), which the desktop app blocks)
    await A.evaluate("renameModal(S.chats[0])"); await A.wait_for_timeout(200); await A.fill('#rn-name', 'Lake crew'); await A.click('[data-a=renamechat]'); await A.wait_for_timeout(200)
    ok(await A.evaluate("S.chats[0].name") == 'Lake crew', 'rename works without a browser prompt')

    # 14. server restart mid-conversation
    subprocess.run("pkill -f 'wrangler dev'", shell=True); time.sleep(2)
    await A.evaluate("sendChat(S.chats[0],{k:'text',text:'sent while the server was down'})"); await A.wait_for_timeout(1500)
    ok(await A.evaluate("S.chats[0].outbox.length") >= 1, 'message waits while the server is down')
    subprocess.Popen("cd /home/claude/owestar-server && nohup npx wrangler dev --port 8787 > /tmp/wd2.log 2>&1 &", shell=True); time.sleep(14)
    for X in (A, B, C): await X.evaluate("retryEverything()")
    await settle(A, B, C, ms=6000)
    ok(await B.evaluate("S.chats[0].msgs.some(m=>m.p.text==='sent while the server was down')") and await A.evaluate("S.chats[0].outbox.length") == 0, 'after the server comes back, the waiting message is delivered')
    ok(await C.evaluate("S.chats[0].msgs.filter(m=>m.p.text==='sent while the server was down').length") == 1, 'and only once')

    # 15. typing indicator clears as soon as the message lands
    await B.evaluate("sendTyping(S.chats[0])"); await A.wait_for_timeout(500)
    typing_on = await A.evaluate("Object.keys(CONN[S.chats[0].id].typing||{}).length")
    await B.evaluate("sendChat(S.chats[0],{k:'text',text:'typed it'})"); await A.wait_for_timeout(1000)
    ok(typing_on == 1 and await A.evaluate("Object.keys(CONN[S.chats[0].id].typing||{}).length") == 0, 'typing dots clear when the message arrives')

    # 16. read receipts don't list your own devices; data survives a reload
    await C.evaluate("go({v:'chat',c:S.chats[0].id})"); await C.wait_for_timeout(1200)
    await A.evaluate("chatStick=true; render()"); await A.wait_for_timeout(400)
    rc = await A.evaluate("document.querySelector('.creceipt')?.textContent || ''")
    ok('Jamie' not in rc, f'receipt: "{rc}"')
    before = await B.evaluate("S.chats[0].msgs.length"); await B.reload(); await B.wait_for_timeout(2500)
    ok(await B.evaluate("S.chats[0].msgs.length") == before, 'messages survive an app restart, without duplicates')

    errs = A.errs + B.errs + C.errs
    ok(not errs, f'no script errors {errs[:3]}')
    print(f'\n{sum(RESULTS)}/{len(RESULTS)} passed')
    await b.close()
asyncio.run(main())
