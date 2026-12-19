#!/usr/bin/env python3
"""Records a ~25 second App Store preview video from the app itself (no audio).
Run: (sh desk/test/dev-servers.sh &)  then  python3 desk/tools/store_video.py   ->  out/store-preview.mp4 (886x1920, 30 fps, H.264)"""
import glob, os, shutil, subprocess, tempfile
from playwright.sync_api import sync_playwright
ROOT = os.environ.get('OWESTAR_ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(os.environ.get('OWESTAR_OUT') or os.path.join(ROOT, 'out'), 'store-preview.mp4')
URL = os.environ.get('OWESTAR_URL', 'http://localhost:8765/index.html')
tmp = tempfile.mkdtemp()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 430, 'height': 932}, is_mobile=True, has_touch=True, record_video_dir=tmp, record_video_size={'width': 430, 'height': 932}, color_scheme='light')
    pg = ctx.new_page(); pg.goto(URL); pg.wait_for_timeout(1500)
    pg.evaluate("S.settings.notify={asked:true};S.settings.style='quiet';S.settings.pip=false;S.seenVer=WOW_VER;save();render()")
    def step(js, ms=2200): pg.evaluate(js); pg.wait_for_timeout(ms)
    pg.wait_for_timeout(1800)                                   # 1 home, balance counts up
    step("go({v:'group',g:S.groups[0].id})", 2600)              # 2 a trip
    step("go({v:'owe'})", 2600)                                 # 3 who owes who
    step("go({v:'total'})", 2400)                               # 4 insights
    step("go({v:'home'})", 1200)
    pg.click('[data-w=board]'); pg.wait_for_timeout(4200)       # 5 podium
    pg.evaluate("modal=null;render()"); pg.wait_for_timeout(500)
    for v in ('mint', 'sunset', 'ink'):                         # 6 vibes
        pg.evaluate(f"S.settings.vibe='{v}';applyTheme();render()"); pg.wait_for_timeout(1300)
    pg.evaluate("S.settings.vibe='paper';applyTheme();render()"); pg.wait_for_timeout(900)
    ctx.close(); b.close()
src = glob.glob(os.path.join(tmp, '*.webm'))[0]
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-vf', 'scale=886:1920:flags=lanczos,fps=30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', OUT], check=True)
shutil.rmtree(tmp, ignore_errors=True); print('Saved', OUT)
