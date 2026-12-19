"""Leaderboard podium, what's new + tell-a-friend, email reminder box, tile grid."""
import re
from playwright.sync_api import sync_playwright
res = []
def check(n, c): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for name, vp in (('phone', {'width': 390, 'height': 844}), ('desktop', {'width': 1280, 'height': 860})):
        pg = b.new_page(viewport=vp); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.add_init_script("window.__WHATSNEW=true")
        pg.goto('http://localhost:8765/index.html'); pg.evaluate("localStorage.clear()"); pg.reload()
        pg.click('[data-a=startempty]'); pg.evaluate("S.settings.notify.asked=true;modal=null;render()")
        check(f'{name}: Home has a Leaderboard tile', pg.locator('[data-w=board]').count() == 1)
        rows = pg.evaluate("(()=>{const t=[...document.querySelectorAll('.qacts .qa')].map(e=>Math.round(e.getBoundingClientRect().top/30));const m={};t.forEach(x=>m[x]=(m[x]||0)+1);return Object.values(m)})()")
        check(f'{name}: tiles fill the grid ({rows})', sum(rows) == 11 and (rows == [3, 3, 3, 1, 1] if name == 'phone' else rows == [5, 5, 1]))
        pg.click('[data-w=board]'); pg.wait_for_timeout(2600)
        check(f'{name}: podium shows User1, User2, User3 in places 1 to 3', all(t in pg.inner_text('#lb') for t in ('User1', 'User2', 'User3')) and pg.evaluate("[...document.querySelectorAll('.lb-col')].map(c=>c.className.match(/r(\\d)/)[1]).join('')") == '213')
        check(f'{name}: three different Pips', pg.locator('.lb .pip-feel').count() == 3 and pg.evaluate("new Set([...document.querySelectorAll('.lb .pip-feel')].map(e=>e.getAttribute('class'))).size") == 3)
        check(f'{name}: first place is the tallest block', pg.evaluate("(()=>{const h=n=>document.querySelector('.lb-col.r'+n+' .lb-blk').getBoundingClientRect().height;return h(1)>h(2)&&h(2)>h(3)})()"))
        check(f'{name}: points count up', '2,480' in pg.inner_text('#lb'))
        check(f'{name}: crown on the winner and nothing clipped', pg.evaluate("(()=>{const l=document.getElementById('lb').getBoundingClientRect(),c=document.querySelector('.pip-crown').getBoundingClientRect();return c.top>=l.top})()"))
        pg.screenshot(path=f'/tmp/t/lb_final_{name}.png'); pg.keyboard.press('Escape'); pg.evaluate("modal=null;render()")
        pg.evaluate("S.seenVer='1.6.4';save();wowMaybeNew()"); pg.wait_for_timeout(500)
        check(f'{name}: what\'s new opens after an update', "New in Owestar" in pg.inner_text('body'))
        pg.evaluate("S.groups[0].expenses.length<3&&S.groups[0].expenses.push(...[1,2,3].map(i=>({id:'x'+i,desc:'t'+i,amount:100,payer:S.groups[0].members[0].id,date:Date.now(),type:'equal',values:{}})));save()")
        pg.click('[data-w=newok]'); pg.wait_for_timeout(1200)
        check(f'{name}: then (not before) the tell-a-friend card', 'Tell a friend' in pg.inner_text('body') and 'Not now' in pg.inner_text('body'))
        pg.screenshot(path=f'/tmp/t/ask_{name}.png'); pg.click('[data-w=askno]'); pg.wait_for_timeout(300)
        check(f'{name}: no page errors', not errs); pg.close()

    pg = b.new_page(viewport={'width': 1280, 'height': 860}); pg.goto('http://localhost:8765/index.html'); pg.evaluate("localStorage.clear()"); pg.reload()
    pg.click('[data-a=startempty]'); pg.evaluate("S.settings.notify.asked=true;S.settings.style='auto';modal=null;save();go({v:'settings'})"); pg.wait_for_timeout(400)
    pg.locator('[data-w=vibe][data-id=mint]').scroll_into_view_if_needed(); pg.click('[data-w=vibe][data-id=mint]'); pg.wait_for_timeout(500)
    check('vibe from Match device switches to Quiet and shows', pg.evaluate("document.getElementById('app').className").find('vibe-mint') > 0 and pg.evaluate("isQuiet()"))
    pg.locator('[data-w=dock]').scroll_into_view_if_needed(); pg.click('[data-w=dock]'); pg.wait_for_timeout(300)
    check('Pin to dock guide opens with launcher download', 'Pin Owestar to your dock' in pg.evaluate("document.body.textContent") and pg.locator('[data-w=dockfile]').count() == 1)
    pg.close()
    b.close()
print(sum(res), '/', len(res)); raise SystemExit(0 if all(res) else 1)
