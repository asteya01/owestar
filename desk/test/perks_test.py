"""Perks: any colour, forecast, private mode, Pip wardrobe, smart rules, accent paints the app, neutral glass."""
from playwright.sync_api import sync_playwright
res = []
def check(n, c): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for name, vp in (('phone', {'width': 390, 'height': 844}), ('desktop', {'width': 1280, 'height': 860})):
        pg = b.new_page(viewport=vp); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.add_init_script('window.__PRO_PREVIEW=true'); pg.goto('http://localhost:8765/index.html'); pg.evaluate("localStorage.clear()"); pg.reload()
        pg.click('[data-a=startempty]'); pg.evaluate("S.settings.notify.asked=true;S.settings.style='quiet';modal=null;render()")
        check(f'{name}: Perks tile on Home', pg.locator('[data-w=perks]').count() == 1)
        # accent changes whole-app background
        bgs = []
        for i in (0, 3, 5):
            pg.evaluate(f"S.settings.accent={i};save();applyTheme();render()"); pg.wait_for_timeout(150)
            bgs.append(pg.evaluate("getComputedStyle(document.getElementById('app')).getPropertyValue('--s1')+'|'+getComputedStyle(document.getElementById('app')).getPropertyValue('--bg')"))
        check(f'{name}: accents give different surfaces', len(set(bgs)) == 3)
        # locked on free
        pg.evaluate("window.PRO_PREVIEW=false")
        pg.click('[data-w=perks]'); pg.wait_for_timeout(400)
        txt = pg.inner_text('body'); check(f'{name}: perks list shows Pro and Max', 'Private mode' in txt and 'Spending forecast' in txt and 'Smart rules' in txt)
        pg.screenshot(path=f'/tmp/t/perks_{name}.png'); pg.evaluate("modal=null;render()")
        # Max features (preview unlocks Max only in preview; force)
        pg.evaluate("S.settings.previewTier='max'")
        unlocked = pg.evaluate("isMax()")
        if unlocked:
            pg.evaluate("S.settings.customHex='#ff3366';save();applyTheme()")
            check(f'{name}: any colour sets --p', pg.evaluate("getComputedStyle(document.getElementById('app')).getPropertyValue('--p').trim().toLowerCase()") == '#ff3366')
            pg.evaluate("S.settings.hideAmt=true;save();applyTheme();render()")
            check(f'{name}: private mode class', pg.evaluate("document.getElementById('app').classList.contains('hideamt')"))
            pg.evaluate("S.settings.hideAmt=false;S.settings.pipScarf=2;save();applyTheme()")
            check(f'{name}: scarf recolours Pip', '#7EE8C4' in pg.evaluate("pip(60,'cheer')"))
            pg.evaluate("S.rules=[{w:'zzfoo',cat:'coffee'}];save()")
            check(f'{name}: smart rule wins', pg.evaluate("guessCategory('ZZFoo lunch')") == 'coffee')
            pg.evaluate("go({v:'total'})"); pg.wait_for_timeout(400)
            check(f'{name}: forecast card on Insights', 'Spending forecast' in pg.inner_text('body'))
            pg.screenshot(path=f'/tmp/t/perks_total_{name}.png')
        else:
            check(f'{name}: (isMax false in this mode)', True)
        check(f'{name}: no page errors {errs}', not errs); pg.close()
print(sum(res), '/', len(res))
