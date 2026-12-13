"""Quick add with no group: every 'who paid' direction, tips, date, repeat, add another. Phone + desktop."""
import sys
from playwright.sync_api import sync_playwright
res = []
def check(n, c): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for name, vp, scheme in (('phone', {'width': 390, 'height': 844}, 'light'), ('desk', {'width': 1280, 'height': 860}, 'dark')):
        pg = b.new_page(viewport=vp, color_scheme=scheme); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1500)
        try: pg.click('[data-a=startempty]', timeout=2000)
        except Exception: pass
        pg.evaluate("S.settings.notify=S.settings.notify||{};S.settings.notify.asked=true;modal=null;S.groups=[];S.friends=[];S.bills=[];save();render()")
        add = lambda: pg.click('.qa[data-a=quickadd], .sadd >> visible=true')
        def sent(): return pg.inner_text('.qxsum')
        # 1. brand-new person, no groups: I paid, split
        add(); pg.wait_for_timeout(400); pg.keyboard.type('42+18'); pg.keyboard.press('Enter'); pg.keyboard.type('Dinner')
        pg.click('[data-k=new]'); pg.keyboard.type('Mark'); pg.keyboard.press('Enter'); pg.wait_for_timeout(250)
        check(name + ' default: Mark owes you $30', sent() == 'Mark owes you $30.00.')
        pg.click('[data-k=save]'); pg.wait_for_timeout(500)
        check(name + ' group made quietly', pg.evaluate("S.groups.length===1 && S.groups[0].name==='You & Mark'"))
        # 2. they paid, split -> I owe half
        for label, want, cond in (('Mark paid', 'You owe Mark $4.50.', "e.payers[m]===900 && e.values[y]===1 && e.values[m]===1"),
                                  ('I paid for them', 'Mark owes you $9.00.', "e.payers[y]===900 && e.values[m]===1 && !e.values[y]"),
                                  ('Mark paid for me', 'You owe Mark $9.00.', "e.payers[m]===900 && e.values[y]===1 && !e.values[m]")):
            add(); pg.wait_for_timeout(350); pg.keyboard.type('9'); pg.keyboard.press('Enter'); pg.keyboard.type('Coffee')
            pg.click('.qxc[data-k=p]'); pg.click(f'.qxh:has-text("{label}")'); pg.wait_for_timeout(200)
            check(f'{name} "{label}" says: {want}', sent() == want)
            pg.click('[data-k=save]'); pg.wait_for_timeout(450)
            ok = pg.evaluate("(()=>{const g=S.groups[0],e=g.expenses[g.expenses.length-1],y=g.members[0].id,m=g.members[1].id;return %s})()" % cond)
            check(f'{name} "{label}" saved the right way round', ok)
        # 3. tip + date + repeat + add another
        add(); pg.wait_for_timeout(350); pg.keyboard.type('100'); pg.keyboard.press('Enter'); pg.keyboard.type('Pizza')
        pg.click('.qxc[data-k=p]'); pg.click('[data-k=tip][data-v="20"]'); pg.wait_for_timeout(200)
        check(name + ' 20% tip makes $120', pg.evaluate("QX.amount") == '120.00')
        pg.check('#qx-repeat'); pg.check('#qx-again'); pg.fill('#qx-date', '2026-12-01'); pg.click('[data-k=save]'); pg.wait_for_timeout(900)
        check(name + ' repeat made a monthly bill', pg.evaluate("S.bills.length===1 && S.bills[0].amount===12000"))
        check(name + ' add another reopened with Mark picked', pg.evaluate("!!document.querySelector('.qxm') && QX.sel.length===1"))
        check(name + ' backdated', pg.evaluate("new Date(S.groups[0].expenses.slice(-1)[0].date).toISOString().slice(0,10)==='2026-12-01'"))
        pg.screenshot(path=f'/tmp/t/qx2_{name}.png')
        check(name + ' no page errors', not errs); print(errs)
        pg.close()
    b.close()
print('%d/%d passed' % (sum(res), len(res))); sys.exit(0 if all(res) else 1)
