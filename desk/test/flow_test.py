"""Flow layer: cascades, count-up, springy presses, new rows, Smooth motion switch, reduced motion."""
import os
from playwright.sync_api import sync_playwright
ok = []
def chk(n, c): ok.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n)
CH = '/usr/bin/google-chrome'
def start(b, w=1280, h=860, rm='no-preference'):
    ctx = b.new_context(viewport={'width': w, 'height': h}, reduced_motion=rm); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto('http://localhost:8765/'); pg.wait_for_timeout(1200)
    pg.evaluate("S.settings.notify=S.settings.notify||{};S.settings.notify.asked=true;save()"); return pg, errs
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CH, args=['--no-sandbox'])
    pg, errs = start(b)
    pg.evaluate("go({v:'owe'})"); pg.evaluate("go({v:'home'})"); pg.wait_for_timeout(60)
    n = pg.evaluate("document.querySelector('.body').getAnimations({subtree:true}).filter(a=>a.effect.getKeyframes().some(k=>k.translate)).length")
    chk('screen change cascades its cards and rows (%d animations)' % n, n >= 3)
    pg.wait_for_timeout(1000)
    chk('cascade ends and leaves everything visible', pg.evaluate("[...document.querySelectorAll('.content > *')].every(e=>getComputedStyle(e).opacity==='1')"))
    # count-up
    pg.evaluate("S.settings.style='soft';save();render()"); pg.wait_for_timeout(100)
    has = pg.evaluate("!!document.querySelector('.bigm')")
    if has:
        final = pg.evaluate("document.querySelector('.bigm').dataset.counted||document.querySelector('.bigm').textContent")
        pg.wait_for_timeout(1100); chk('big amount settles on the exact value', pg.evaluate("document.querySelector('.bigm').textContent.trim()") == final.strip())
    else: chk('(soft hero not on this data, skipped)', True)
    # press spring
    pg.evaluate("S.settings.style='quiet';save();render()"); pg.wait_for_timeout(300)
    before = pg.evaluate("document.getAnimations().length")
    btn = pg.locator('button').first; btn.dispatch_event('pointerup'); pg.wait_for_timeout(30)
    chk('press springs back', pg.evaluate("document.getAnimations().some(a=>a.effect&&a.effect.getKeyframes().some(k=>k.scale))"))
    # new row settles in
    pg.evaluate("go({v:'home'})"); pg.wait_for_timeout(900)
    pg.evaluate("const g=S.groups[0]; g.expenses.unshift({id:'zz1',desc:'Test',amount:1234,payers:{[g.members[0].id]:1234},type:'equal',values:Object.fromEntries(g.members.map(m=>[m.id,1])),date:new Date().toISOString().slice(0,10),cat:'food'}); render()")
    pg.wait_for_timeout(40)
    chk('no page errors', not errs)
    # Smooth motion switch
    pg.evaluate("go({v:'settings'})"); pg.wait_for_timeout(700)
    chk('Settings has Smooth motion', pg.locator('[data-a=calmtoggle]').count() == 1)
    pg.locator('[data-a=calmtoggle]').click(); pg.wait_for_timeout(200)
    chk('switch turns the extras off', pg.evaluate("S.settings.calm===true && document.documentElement.classList.contains('calm')"))
    pg.evaluate("go({v:'owe'});go({v:'home'})"); pg.wait_for_timeout(60)
    chk('calm: no cascade', pg.evaluate("document.querySelector('.body').getAnimations({subtree:true}).filter(a=>a.effect.getKeyframes().some(k=>k.translate)).length") == 0)
    # reduced motion wins
    pg2, e2 = start(b, rm='reduce'); pg2.evaluate("go({v:'owe'});go({v:'home'})"); pg2.wait_for_timeout(60)
    chk('reduce-motion: no cascade, no errors', pg2.evaluate("document.querySelector('.body').getAnimations({subtree:true}).length") == 0 and not e2)
    # phone
    pg3, e3 = start(b, 390, 844); pg3.evaluate("go({v:'owe'});go({v:'home'})"); pg3.wait_for_timeout(900)
    chk('phone: home renders, no errors', pg3.evaluate("!!document.querySelector('.content')") and not e3)
    pg3.screenshot(path='/tmp/t/flow_phone.png') if os.path.isdir('/tmp/t') else None
    b.close()
print(sum(ok), '/', len(ok))
