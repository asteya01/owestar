#!/usr/bin/env python3
"""Makes App Store / Google Play screenshots from the app itself.
Run:  python3 desk/tools/store_shots.py      (needs the app server: sh desk/test/dev-servers.sh)
Output: out/store-screenshots/  iphone-6.7 (1290x2796), iphone-6.5 (1242x2688), ipad-12.9 (2048x2732), android (1080x2400)
"""
import os, sys
from playwright.sync_api import sync_playwright
ROOT = os.environ.get('OWESTAR_ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(os.environ.get('OWESTAR_OUT') or os.path.join(ROOT, 'out'), 'store-screenshots')
URL = os.environ.get('OWESTAR_URL', 'http://localhost:8765/')
SIZES = {'iphone-6.7': (430, 932, 3), 'iphone-6.5': (414, 896, 3), 'ipad-12.9': (1024, 1366, 2), 'android': (360, 800, 3)}
SCREENS = [('1-home', "go({v:'home'})"), ('2-group', "go({v:'group',g:S.groups[0].id})"), ('3-owe', "go({v:'owe'})"), ('4-insights', "go({v:'total'})"), ('5-calendar', "go({v:'cal'})"), ('6-bills', "go({v:'rent'})")]
chrome = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=chrome, args=['--no-sandbox'])
    for dev, (w, h, dpr) in SIZES.items():
        os.makedirs(os.path.join(OUT, dev), exist_ok=True)
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, is_mobile=True, has_touch=True, color_scheme='light')
        pg = ctx.new_page(); pg.goto(URL); pg.wait_for_timeout(1500)
        pg.evaluate("S.settings.notify={asked:true};S.settings.style='quiet';S.settings.mode='light';S.settings.pip=false;save();render()")
        for name, js in SCREENS:
            pg.evaluate(js); pg.wait_for_timeout(1100)
            pg.screenshot(path=os.path.join(OUT, dev, f'{name}.png'))
        ctx.close()
    b.close()
print('Saved to', OUT)
