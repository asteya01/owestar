#!/usr/bin/env python3
"""Store-build check. Opens the app the way the App Store / Play build runs it and fails if Apple or Google
would object: visible Stripe / web-checkout wording, buy buttons that are not hidden, missing paywall terms,
privacy or support links, or page errors.
Run:  (sh desk/test/dev-servers.sh &)  then  python3 desk/tools/store_check.py"""
import os, re, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get('OWESTAR_URL', 'http://localhost:8765/index.html')
BAD = [r'stripe', r'checkout', r'pay (on|at) (our|the) (web|site)', r'buy (it )?on the web', r'cheaper on', r'credit card', r'debit card', r'®']
SCREENS = ['home', 'pro', 'settings', 'owe', 'total', 'rent', 'cal', 'chats']
fails, notes = [], []
def ok(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' ' + extra if extra and not cond else ''))
    if not cond: fails.append(name)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None, args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script('window.__STORE_BUILD = true; window.__REAL_START = true;')
    pg.goto(URL); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(800)
    try: pg.click('[data-a=startempty]', timeout=3000)
    except Exception: pass
    pg.evaluate("S.settings.notify&&(S.settings.notify.asked=true);modal=null;save()")
    ok('store mode is on', pg.evaluate("document.documentElement.classList.contains('store')"))
    for s in SCREENS:
        pg.evaluate(f"go({{v:'{s}'}})"); pg.wait_for_timeout(600)
        vis = pg.evaluate("""(()=>{const out=[];const w=document.createTreeWalker(document.getElementById('app'),NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const e=n.parentElement;if(!e||/SCRIPT|STYLE/.test(e.tagName))continue;const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden')continue;let h=false,x=e;while(x&&x.id!=='app'){if(getComputedStyle(x).display==='none'){h=true;break}x=x.parentElement}if(!h)out.push(n.textContent)}return out.join(' ')})()""")
        for pat in BAD:
            m = re.search(pat, vis, re.I)
            ok(f'{s}: no "{pat}" wording', not m, f'-> ...{vis[max(0,m.start()-40):m.end()+40]}...' if m else '')
    pg.evaluate("go({v:'pro'})"); pg.wait_for_timeout(600)
    ok('paywall: buy buttons hidden', pg.evaluate("[...document.querySelectorAll('[data-a=probuy],[data-a=proupgrade],[data-a=proportal]')].every(e=>getComputedStyle(e).display==='none')"))
    t = pg.evaluate("document.getElementById('app').textContent")
    ok('paywall: renewal terms shown', 'renews each year unless you cancel' in t)
    ok('paywall: Terms, Privacy and Restore links', all(pg.locator(f'[data-a={a}]').count() for a in ('spterms', 'spprivacy', 'qolrestore')))
    pg.evaluate("go({v:'settings'})"); pg.wait_for_timeout(600)
    st = pg.evaluate("document.body.textContent")
    ok('settings: Report a problem, Privacy, Delete account, Restore purchases', all(x in st for x in ('Report a problem', 'Privacy policy', 'Restore purchases')) and ('Delete my account' in st or 'Delete account' in st))
    ok('no page errors', not errs, str(errs[:2]))
    b.close()
print('\nAll good for the stores.' if not fails else f'\n{len(fails)} problem(s) to fix before you submit.'); sys.exit(1 if fails else 0)
