"""Juice layer: list glide, ripple, glow, confetti, sheet spring, reveal, calm + reduced motion."""
from playwright.sync_api import sync_playwright
ok = []
def chk(n, c): ok.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n)
def start(b, w=1280, h=860, rm='no-preference'):
    ctx = b.new_context(viewport={'width': w, 'height': h}, reduced_motion=rm); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto('http://localhost:8765/'); pg.wait_for_timeout(1200)
    pg.evaluate("S.settings.notify=S.settings.notify||{};S.settings.notify.asked=true;save()"); return pg, errs
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg, errs = start(b)
    pg.evaluate("go({v:'home'})"); pg.wait_for_timeout(1000)
    # list glide: add an expense on top, the rows below should glide
    pg.evaluate("go({v:'group',g:S.groups[0].id})"); pg.wait_for_timeout(1000)
    n0 = pg.evaluate("document.querySelectorAll('.lrow[data-id]').length")
    pg.evaluate("const g=S.groups[0]; g.expenses.unshift({id:'zz9',desc:'Glide test',amount:999,payers:{[g.members[0].id]:999},type:'equal',values:Object.fromEntries(g.members.map(m=>[m.id,1])),date:new Date().toISOString().slice(0,10),cat:'food'}); render()")
    pg.wait_for_timeout(30)
    gl = pg.evaluate("document.getAnimations().filter(a=>a.effect&&a.effect.getKeyframes().some(k=>k.translate&&/px/.test(k.translate)&&k.translate!=='0px 0px')).length")
    chk('rows glide when the list changes (%d rows, %d glides)' % (n0, gl), n0 < 2 or gl >= 1)
    # ripple + overlay cleanup
    pg.evaluate("go({v:'home'})"); pg.wait_for_timeout(900)
    pg.mouse.move(300, 400); pg.locator('.qa').first.hover(); pg.mouse.down(); pg.wait_for_timeout(60)
    chk('tap ripples out', pg.locator('.fxrip').count() >= 1); pg.mouse.up(); pg.wait_for_timeout(1000)
    chk('ripple cleans itself up', pg.locator('.fxrip').count() == 0)
    pg.evaluate('modal=null;sheet=null;go({v:"home"})'); pg.wait_for_timeout(900)
    pg.locator('.qa').nth(1).hover(); pg.wait_for_timeout(200)
    chk('pointer glow follows the card', pg.evaluate("(()=>{const g=document.querySelector('.fxglow');return !!g&&getComputedStyle(g).opacity!=='0'})()"))
    chk('buttons themselves are untouched (no injected children)', pg.evaluate("document.querySelectorAll('.qa .fxrip,.qa .fxglow,button .fxrip').length") == 0)
    # confetti
    pg.evaluate("say('Settled up with Priya')"); pg.wait_for_timeout(200)
    chk('confetti on settle', pg.evaluate("[...document.querySelectorAll('canvas')].some(c=>c.style.zIndex==='99990')"))
    pg.wait_for_timeout(4800); chk('confetti removes itself', pg.evaluate("![...document.querySelectorAll('canvas')].some(c=>c.style.zIndex==='99990')"))
    pg.evaluate("say('Expense added')"); pg.wait_for_timeout(100)
    chk('sparks on add', pg.evaluate("[...document.querySelectorAll('canvas')].some(c=>c.style.zIndex==='99990')"))
    pg.evaluate("say('Couldn\\'t save that')"); 
    # sheet spring
    pg.evaluate("qxOpen()"); pg.wait_for_timeout(80)
    chk('sheet springs in', pg.evaluate("document.getAnimations().some(a=>/qsheet|qpop|qfade/.test(a.animationName||''))"))
    pg.wait_for_timeout(700); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    chk('no page errors', not errs)
    # calm
    pg.evaluate("S.settings.calm=true;save()"); pg.evaluate("say('Settled up');"); pg.wait_for_timeout(100)
    chk('calm: no confetti', not pg.evaluate("[...document.querySelectorAll('canvas')].some(c=>c.style.zIndex==='99990')"))
    pg.evaluate('modal=null;sheet=null;go({v:"home"})'); pg.wait_for_timeout(900)
    pg.locator('.qa').first.hover(); pg.mouse.down(); pg.wait_for_timeout(50); chk('calm: no ripple', pg.locator('.fxrip').count() == 0); pg.mouse.up()
    pg2, e2 = start(b, rm='reduce'); pg2.evaluate("say('Settled up')"); pg2.wait_for_timeout(100)
    chk('reduce-motion: no confetti, no errors', not pg2.evaluate("[...document.querySelectorAll('canvas')].some(c=>c.style.zIndex==='99990')") and not e2)
    # phone: long screen reveal never hides content
    pg3, e3 = start(b, 390, 844); pg3.evaluate("go({v:'home'})"); pg3.wait_for_timeout(300)
    pg3.wait_for_timeout(3000); chk('phone: nothing left hidden', pg3.evaluate("[...document.querySelectorAll('.content > *')].every(e=>e.style.opacity!=='0')") and not e3)
    pg3.screenshot(path='/tmp/t/juice_phone.png')
    b.close()
print(sum(ok), '/', len(ok))
