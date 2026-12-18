"""Phone window (npm run phone): island hover only on the iPhone 15 Pro, insets applied, no dim layer.
Needs the Expo web server on :8081 (cd apps/ios && npx expo start --web --port 8081)."""
import http.server, threading, io
from playwright.sync_api import sync_playwright
from PIL import Image
html = open('scripts/phone/frame.html').read().replace('__APP__', 'http://localhost:8081')
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(s): s.send_response(200); s.send_header('content-type', 'text/html'); s.end_headers(); s.wfile.write(html.encode())
    def log_message(*a): pass
srv = http.server.HTTPServer(('127.0.0.1', 8098), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
ok = n = 0
def chk(name, c):
    global ok, n; n += 1; ok += bool(c); print(('PASS ' if c else 'FAIL ') + name)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 620, 'height': 1060})
    for d in ['ios', 'se', 'android']:
        pg.goto('http://127.0.0.1:8098/?d=' + d); pg.wait_for_timeout(16000)
        f = [x for x in pg.frames if x.url == 'about:srcdoc'][0]
        f.evaluate("S.welcomed=true;S.settings.demoSeen=true;go({v:'home'})"); pg.wait_for_timeout(2000)
        has = f.evaluate("!!document.querySelector('.owi')")
        chk(d + ': island only on iPhone 15 Pro', has == (d == 'ios'))
        im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB').crop((130, 260, 490, 560))
        px = sorted(im.getdata(), key=lambda c: sum(c))[len(im.getdata()) * 3 // 4]
        chk(d + ': screen not dimmed %s' % (px,), px[0] > 235)
        if d == 'ios':
            pg.mouse.move(310, 172); pg.wait_for_timeout(500)
            chk('hover peeks', f.evaluate("document.querySelector('.owi').classList.contains('peek')"))
            pg.wait_for_timeout(1200)
            chk('rest opens', f.evaluate("document.querySelector('.owi').classList.contains('open')"))
            pg.mouse.move(310, 700); pg.wait_for_timeout(900)
            chk('leave closes', not f.evaluate("document.querySelector('.owi').classList.contains('open')"))
    b.close()
print('%d/%d' % (ok, n))
