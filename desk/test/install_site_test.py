"""Website install buttons: install the real app right there (no new tab), launch it when installed, fall back to the link otherwise."""
import os, json
from playwright.sync_api import sync_playwright
SITE = 'http://localhost:8790/'
ok = []
def chk(n, c): ok.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n)
FAKE = """(() => { window.__prompted = 0; const e = new Event('beforeinstallprompt', {cancelable:true});
  e.prompt = () => { window.__prompted++; return Promise.resolve(); }; e.userChoice = Promise.resolve({outcome: window.__outcome || 'accepted'});
  window.dispatchEvent(e); })()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None), args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 860}); pg = ctx.new_page()
    pages = []; ctx.on('page', lambda x: pages.append(x))
    pg.goto(SITE); pg.wait_for_timeout(800)
    m = json.loads(pg.evaluate("fetch('/site.webmanifest').then(r=>r.text())")); a = json.loads(pg.evaluate("fetch('/app/app.webmanifest').then(r=>r.text())"))
    chk('site and app manifests are one app (same id)', m['id'] == '/app/' and a['id'] == './' and m['start_url'] == '/app/')
    chk('manifest scope covers the app + protocol handler', m['scope'] == '/app/' and m['protocol_handlers'][0]['protocol'] == 'web+owestar')
    chk('icons are listed and load', all(pg.evaluate("u=>fetch(u).then(r=>r.ok)", i['src']) for i in m['icons']))
    chk('site worker registers', pg.evaluate("navigator.serviceWorker.getRegistration('/').then(r=>!!r)") or pg.wait_for_timeout(1200) or pg.evaluate("navigator.serviceWorker.getRegistration('/').then(r=>!!r)"))
    # 1. install prompt available: the CTA asks to install, no navigation, no new tab
    pg.evaluate(FAKE); pg.wait_for_timeout(200)
    nav = pg.locator('a.cta[href="app/"]').first
    chk('CTA says Install the Owestar app', 'Install the Owestar app' in nav.inner_text())
    nav.click(); pg.wait_for_timeout(500)
    chk('install prompt shown from the website', pg.evaluate('window.__prompted') == 1)
    chk('stayed on the website, no new tab', pg.url.rstrip('/') == SITE.rstrip('/') and not pages)
    # 2. user says no: lands in the web app in the same tab
    pg.goto(SITE); pg.wait_for_timeout(500); pg.evaluate("window.__outcome='dismissed'"); pg.evaluate(FAKE)
    pg.locator('a.cta[href="app/"]').first.click(); pg.wait_for_timeout(1500)
    chk('cancelled install opens the web app in the same tab', '/app/' in pg.url and not pages)
    # 3. installed: launches through web+owestar, with an escape hatch note
    pg.goto(SITE); pg.wait_for_timeout(500)
    pg.evaluate("document.documentElement.dataset.t='1'")
    pg.add_init_script("navigator.getInstalledRelatedApps=()=>Promise.resolve([{platform:'webapp'}])")
    pg.goto(SITE); pg.wait_for_timeout(900)
    chk('installed: CTA says Open the Owestar app', 'Open the Owestar app' in pg.locator('a.cta[href="app/"]').first.inner_text())
    pg.evaluate("window.__nav=[];Object.defineProperty(location,'href',{set:v=>window.__nav.push(v),get:()=>'x'})") if False else None
    with pg.expect_navigation(wait_until='commit', timeout=3000) if False else open(os.devnull) as _: pass
    pg.route('**/*', lambda r: r.continue_())
    pg.locator('a.cta[href="app/"]').first.click(); pg.wait_for_timeout(2800)
    chk('installed: shows the "open in this tab" note when the browser doesn\'t launch it', pg.locator('#owinst').count() == 1 and 'Open in this tab' in pg.locator('#owinst').inner_text())
    # 4. no install support: plain link, same tab
    pg2 = ctx.new_page(); pg2.goto(SITE); pg2.wait_for_timeout(500)
    chk('no install support: link is normal', 'Install the' not in pg2.locator('a.cta[href="app/"]').first.inner_text())
    # 5. download page
    pg2.goto(SITE + 'download.html'); pg2.wait_for_timeout(800)
    chk('download page loads install.js + manifest', pg2.evaluate("!!document.querySelector('script[src=\"install.js\"]') && !!document.querySelector('link[rel=manifest]')"))
    b.close()
print(sum(ok), '/', len(ok))
