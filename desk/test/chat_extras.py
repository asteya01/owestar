import asyncio, json
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'; SRV='http://127.0.0.1:8787'; R=[]
def ok(c,m): R.append(c); print(('PASS ' if c else 'FAIL ')+m)
async def device(b,name):
    ctx=await b.new_context(viewport={'width':1280,'height':860},permissions=['microphone','camera','notifications'])
    pg=await ctx.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)))
    await pg.add_init_script("window.__notes=[];window.Notification=class{constructor(t,o){window.__notes.push(t+' | '+(o&&o.body))} static get permission(){return 'granted'} static requestPermission(){return Promise.resolve('granted')} close(){} }")
    await pg.goto(URL); await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.click('[data-a=startempty]')
    await pg.evaluate(f"S.settings.notify.asked=true; S.settings.notify.on=true; S.settings.notify.quiet=false; S.me.name='{name}'; S.settings.chatServer='{SRV}'; save()")
    return pg
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None)),args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'])
    A=await device(b,'Jamie'); B=await device(b,'Sam')
    await A.evaluate("newChat({name:S.groups[0].name,gid:S.groups[0].id})"); await A.wait_for_timeout(800)
    inv=await A.evaluate("inviteFor(S.chats[0]).web"); await B.evaluate(f"joinInvite({json.dumps(inv)})"); await B.wait_for_timeout(1500)
    await A.evaluate("go({v:'chat',c:S.chats[0].id})"); await A.wait_for_timeout(500)
    # mentions: autocomplete
    await A.click('#cm'); await A.keyboard.type('Can you grab ice @Sa'); await A.wait_for_timeout(300)
    ok(await A.locator('#mpop .mopt').count()>=1, 'typing @Sa suggests people'); await A.screenshot(path='/tmp/x-mention.png')
    await A.keyboard.press('Enter'); await A.wait_for_timeout(200)
    ok(await A.evaluate("document.getElementById('cm').value")=='Can you grab ice @Sam ', 'Enter picks the name instead of sending')
    await A.evaluate("S.chats[0].muted=false"); await B.evaluate("S.chats[0].muted=true; save(); go({v:'home'})")
    await A.keyboard.press('Enter'); await A.wait_for_timeout(1500)
    notes=await B.evaluate("window.__notes"); ok(any('mentioned you' in n for n in notes), f'a mention notifies even in a muted chat: {notes[-1:]}')
    ok(await B.evaluate("S.chats[0].mentions")==1, 'chat list counts the mention')
    await B.evaluate("go({v:'chat',c:S.chats[0].id})"); await B.wait_for_timeout(500)
    ok(await B.locator('.bub-row.mentioned .at.me').count()==1, 'the mention is highlighted for Sam'); await B.screenshot(path='/tmp/x-mentioned.png')
    # pins
    mid=await A.evaluate("S.chats[0].msgs.find(m=>m.p.text&&m.p.text.startsWith('Can you')).id")
    await A.evaluate("sendChat(S.chats[0],{k:'text',text:'Airbnb door code is 4821'})"); await A.wait_for_timeout(1000)
    code=await A.evaluate("S.chats[0].msgs.find(m=>m.p.text==='Airbnb door code is 4821').id")
    await A.evaluate(f"chatClick('msgmenu',{{dataset:{{id:'{code}'}}}})"); await A.click('.opt:has-text("Pin for everyone")'); await A.wait_for_timeout(1500)
    ok(await B.locator('.cpin:has-text("4821")').count()==1, 'pinned message shows at the top for everyone'); await B.screenshot(path='/tmp/x-pin.png')
    # voice note
    await A.click('[data-a=recstart]'); await A.wait_for_timeout(2600)
    ok(await A.locator('.ccomp.rec').count()==1, 'recording bar shows a live timer'); await A.screenshot(path='/tmp/x-rec.png')
    await A.click('[data-a=recsend]'); await A.wait_for_timeout(2500)
    v=await B.evaluate("(m=>m&&[m.p.dur,(m.p.wave||[]).length,!!m.p.imgKey])([...S.chats[0].msgs].reverse().find(m=>m.p.k==='voice'))")
    ok(v and v[0]>=2 and v[1]==40 and v[2], f'voice note arrives with length and waveform: {v}')
    vid=await B.evaluate("[...S.chats[0].msgs].reverse().find(m=>m.p.k==='voice').id")
    await B.evaluate("chatStick=true;render()"); await B.wait_for_timeout(300)
    await B.click(f'[data-a=vplay][data-id="{vid}"]'); await B.wait_for_timeout(1200)
    ok(await B.evaluate("!!AUD && !AUD.el.paused && AUD.el.currentTime>0"), 'it plays on the other device'); await B.screenshot(path='/tmp/x-voice.png')
    await B.wait_for_timeout(2500); ok(await B.evaluate("!AUD"), 'and stops at the end')
    # trip report
    html=await A.evaluate("reportHTML(S.groups[0])")
    ok('Who paid, and what they owe' in html and 'Settle up' in html and 'Every expense' in html, 'trip report has totals, settle-up and every expense')
    rp=await b.new_page(); await rp.set_content(html); await rp.wait_for_timeout(300); await rp.screenshot(path='/tmp/x-report.png', full_page=True)
    await rp.pdf(path='/tmp/x-report.pdf', format='Letter', print_background=True)
    import os; ok(os.path.getsize('/tmp/x-report.pdf')>20000, 'report prints to PDF')
    errs=A.errs+B.errs; ok(not errs, f'no errors {errs[:2]}')
    print(f'{sum(R)}/{len(R)} passed'); await b.close()
asyncio.run(main())
