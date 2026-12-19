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
# (file, caption headline, setup JS, optional click selector). Captions are the headline on the framed version.
SCREENS = [('1-home', 'Everyone square,\nevery time.', "go({v:'home'})", None),
           ('2-group', 'Add it once.\nEveryone sees it.', "go({v:'group',g:S.groups[0].id})", None),
           ('3-owe', 'Settle up in the\nfewest payments.', "go({v:'owe'})", None),
           ('4-insights', 'See where it\nall goes.', "go({v:'total'})", None),
           ('5-calendar', 'Never miss a\ndue date.', "go({v:'cal'})", None),
           ('6-bills', 'Rent and bills,\nsorted.', "go({v:'rent'})", None),
           ('7-podium', 'Play for\nthe podium.', "go({v:'home'})", '[data-w=board]'),
           ('8-vibes', 'Make it\nyours.', "S.settings.vibe='sunset';applyTheme();go({v:'home'})", None)]
from PIL import Image, ImageDraw, ImageFont, ImageFilter
FONT = next((f for f in ('/usr/share/fonts/truetype/google-fonts/ofl/dmsans/DMSans[opsz,wght].ttf', '/usr/share/fonts/opentype/inter/Inter-Bold.otf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf') if os.path.exists(f)), None)
def frame(src, dst, caption, W, H):
    """Navy-to-violet card with the headline on top and the real screenshot below in a rounded frame (original look, no device art)."""
    im = Image.open(src).convert('RGB'); CW, CH = W, H
    bg = Image.new('RGB', (CW, CH)); d = ImageDraw.Draw(bg)
    for y in range(CH):
        k = y / CH; d.line([(0, y), (CW, y)], fill=(int(5 + 70 * k), int(6 + 30 * k * k), int(17 + 150 * k)))
    fs = int(CW * 0.085)
    try:
        f = ImageFont.truetype(FONT, fs)
        try: f.set_variation_by_axes([14, 800])
        except Exception: pass
    except Exception: f = ImageFont.load_default()
    y = int(CH * 0.045)
    for line in caption.split('\n'):
        d.text((CW // 2, y), line, font=f, fill=(255, 255, 255), anchor='ma'); y += int(fs * 1.12)
    sw = int(CW * 0.8); sh = int(im.height * sw / im.width); top = int(CH * 0.215)
    shot = im.resize((sw, sh), Image.LANCZOS); r = int(sw * 0.085)
    mask = Image.new('L', (sw, sh), 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, sw, sh], r, fill=255)
    sh_img = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); ImageDraw.Draw(sh_img).rounded_rectangle([(CW - sw) // 2, top + 24, (CW + sw) // 2, top + sh + 24], r, fill=(0, 0, 0, 110))
    bg = Image.alpha_composite(bg.convert('RGBA'), sh_img.filter(ImageFilter.GaussianBlur(28))).convert('RGB')
    bg.paste(shot, ((CW - sw) // 2, top), mask)
    bg.crop((0, 0, CW, CH)).resize((W, H), Image.LANCZOS).save(dst)
chrome = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=chrome, args=['--no-sandbox'])
    for dev, (w, h, dpr) in SIZES.items():
        os.makedirs(os.path.join(OUT, dev), exist_ok=True)
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, is_mobile=True, has_touch=True, color_scheme='light')
        pg = ctx.new_page(); pg.goto(URL); pg.wait_for_timeout(1500)
        pg.evaluate("S.settings.notify={asked:true};S.settings.style='quiet';S.settings.mode='light';S.settings.pip=false;save();render()")
        for name, cap, js, click in SCREENS:
            pg.evaluate("modal=null;S.settings.vibe='paper';applyTheme()"); pg.evaluate(js); pg.wait_for_timeout(1100)
            if click:
                pg.click(click); pg.wait_for_timeout(3000)
            os.makedirs(os.path.join(OUT, dev, 'plain'), exist_ok=True)
            raw = os.path.join(OUT, dev, 'plain', f'{name}.png'); pg.screenshot(path=raw)
            frame(raw, os.path.join(OUT, dev, f'{name}.png'), cap, w * dpr, h * dpr)
        ctx.close()
    b.close()
print('Saved to', OUT)
