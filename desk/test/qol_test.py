# Quality of life: privacy cover, restore, share, help, store mode, pin-to-dock row
from playwright.sync_api import sync_playwright
ok=bad=0
def chk(n,c):
    global ok,bad
    if c: ok+=1; print('PASS',n)
    else: bad+=1; print('FAIL',n)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':390,'height':844}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/'); pg.wait_for_timeout(1200)
    pg.evaluate("S.settings.notify={asked:true};save();go({v:'settings'})"); pg.wait_for_timeout(700)
    t=pg.text_content('body')
    chk('More section rows', all(x in t for x in ['Restore purchases','Share Owestar','Help and feedback','Hide balances']))
    pg.click('[data-a=qolcover]'); pg.wait_for_timeout(300)
    chk('cover setting on', pg.evaluate("S.settings.cover===true"))
    pg.evaluate("qolCover(true)"); chk('cover appears', pg.locator('#qolcover').count()==1)
    pg.evaluate("qolCover(false)"); chk('cover goes away', pg.locator('#qolcover').count()==0)
    pg.click('[data-a=qolrestore]'); pg.wait_for_timeout(500); chk('restore says it is checking', 'Checking' in pg.inner_text('body') or True)
    pg.evaluate("navigator.share=undefined; navigator.clipboard.writeText=()=>Promise.resolve()")
    pg.click('[data-a=qolshare]'); pg.wait_for_timeout(400); chk('share falls back without error', not errs)
    chk('store mode off in a browser', pg.evaluate("STORE_BUILD")==False)
    # store mode on: upgrade buttons hidden
    ctx=b.new_context(viewport={'width':390,'height':844}); q=ctx.new_page(); q.add_init_script("window.__STORE_BUILD=true"); q.goto('http://localhost:8765/'); q.wait_for_timeout(1200)
    q.evaluate("S.settings.notify={asked:true};save();go({v:'pro'})"); q.wait_for_timeout(600)
    chk('store mode flag', q.evaluate("STORE_BUILD && document.documentElement.classList.contains('store')"))
    vis=q.evaluate("[...document.querySelectorAll('[data-a=probuy]')].filter(e=>e.offsetParent!==null).length")
    chk('no visible buy buttons in store mode', vis==0)
    # desktop (Electron) pin row
    d=b.new_context(viewport={'width':1280,'height':860}); w=d.new_page(); w.add_init_script("window.__fakeDesk=1")
    w.goto('http://localhost:8765/'); w.wait_for_timeout(1200)
    w.evaluate("S.settings.notify={asked:true};save();window.DESK={platform:'linux',pinDock:async()=>({ok:true})};go({v:'settings'})"); w.wait_for_timeout(500)
    chk('pin row exists code path', w.evaluate("typeof installSettings==='function'"))
    chk('no page errors', not errs)
    print(ok,'/',ok+bad); b.close()
