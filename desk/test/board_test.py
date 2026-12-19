"""Leaderboard section, levels, quests, Who pays? roulette, Nudge writer, Pro/Max gating."""
from playwright.sync_api import sync_playwright
res = []
def check(n, c): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for name, vp in (('desktop', {'width': 1280, 'height': 860}), ('phone', {'width': 390, 'height': 844})):
        pg = b.new_page(viewport=vp); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:8765/index.html'); pg.evaluate("localStorage.clear()"); pg.reload()
        pg.click('[data-a=startempty]'); pg.evaluate("{const d=demo();S.groups=d.groups;S.friends=d.friends;S.bills=d.bills;S.mine=d.mine||S.mine};S.settings.notify.asked=true;S.settings.style='quiet';save();modal=null;go({v:'home'});render()"); pg.wait_for_timeout(300)
        check(f'{name}: nav has Leaderboard', pg.locator('[data-v=board]').count() >= (1 if name == 'desktop' else 0))
        check(f'{name}: Home tile exists', pg.locator('[data-w=board]').count() >= 1)
        pg.evaluate("go({v:'board'})"); pg.wait_for_timeout(900)
        t = pg.evaluate("document.body.textContent")
        check(f'{name}: board screen', 'Leaderboard' in t and 'quests' in t and 'How points work' in t and pg.locator('#lb').count() == 1)
        check(f'{name}: pts counted up', pg.evaluate("[...document.querySelectorAll('.lb-pts')].every(e=>/pts/.test(e.textContent))"))
        pg.screenshot(path=f'/tmp/t/board_{name}.png')
        # level / quest claim
        pg.evaluate("S.groups[0].expenses.push(...[1,2,3].map(i=>({id:'q'+i,desc:'Q',amount:1000,payers:{[me(S.groups[0])]:1000},type:'equal',values:Object.fromEntries(S.groups[0].members.map(m=>[m.id,1])),date:Date.now(),cat:'general'})));save();render()"); pg.wait_for_timeout(300)
        check(f'{name}: quest ready to claim', pg.locator('[data-b=claim]').count() >= 1)
        xp0 = pg.evaluate("bdMe().xp"); pg.click('[data-b=claim] >> nth=0'); pg.wait_for_timeout(300)
        check(f'{name}: claim adds XP', pg.evaluate("bdMe().xp") > xp0)
        # gating
        pg.click('[data-b=tab][data-t=groups]'); pg.wait_for_timeout(300)
        check(f'{name}: groups league gated on Free', pg.evaluate("bdTab")=='friends')
        pg.evaluate("modal=null;sheet=null;render()")
        # roulette
        pg.evaluate("S.settings.calm=true;window.bdRl=null"); pg.click('[data-b=roulette]'); pg.wait_for_timeout(300)
        pg.click('[data-b=spin]'); pg.wait_for_timeout(600)
        check(f'{name}: roulette picks someone', pg.evaluate("!!bdRl.res && bdRl.res.name.length>0"))
        pg.screenshot(path=f'/tmp/t/board_roulette_{name}.png'); pg.evaluate("modal=null;render()")
        # nudge
        pg.click('[data-b=nudge] >> nth=-1'); pg.wait_for_timeout(300)
        check(f'{name}: nudge writes a message', len(pg.input_value('#bd-msg')) > 20)
        pg.click('[data-b=ngt][data-t=pirate]'); pg.wait_for_timeout(300)
        check(f'{name}: pirate tone gated on Free', pg.evaluate('bdNg.tone')=='gentle')
        pg.evaluate("modal=null;sheet=null;render()")
        # Max unlocks
        pg.evaluate("window.PRO_PREVIEW=true")
        check(f'{name}: no page errors {errs}', not errs); pg.close()
    # Pro/Max preview
    pg = b.new_page(viewport={'width': 390, 'height': 844}); pg.add_init_script('window.__PRO_PREVIEW=true'); pg.goto('http://localhost:8765/index.html'); pg.evaluate("localStorage.clear()"); pg.reload()
    pg.click('[data-a=startempty]'); pg.evaluate("{const d=demo();S.groups=d.groups;S.friends=d.friends;S.bills=d.bills;S.mine=d.mine||S.mine};S.settings.notify.asked=true;save();go({v:'board'})"); pg.wait_for_timeout(500)
    pg.click('[data-b=tab][data-t=groups]'); pg.wait_for_timeout(300)
    check('Pro: group league opens', 'Group league' in pg.evaluate("document.body.textContent"))
    check('Max: trophy shelf unlocked', pg.locator('.bd-tro').count() == 3 and pg.locator('[data-b=trophies]').count() == 0)
    pg.screenshot(path='/tmp/t/board_pro.png')
print(sum(res), '/', len(res))
