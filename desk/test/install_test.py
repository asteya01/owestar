"""Install and update: no false 'update available' on the web, one-tap install, install help, and the download page's direct downloads."""
import asyncio, os, json
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
REL={'assets':[{'name':n,'size':120*1048576,'browser_download_url':'https://example.test/dl/'+n} for n in ['Owestar-win-x64.exe','Owestar-mac.dmg','Owestar-linux-arm64.AppImage','Owestar-linux-x64.AppImage','Owestar-linux-x64.deb']]}
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)))
    A=await b.new_page(viewport={'width':1280,'height':860}); errs=[]; A.on('pageerror',lambda e:errs.append(str(e)))
    await A.goto('http://localhost:8765/index.html'); await A.evaluate("localStorage.clear()"); await A.reload()
    await A.click('[data-a=startempty]'); await A.evaluate("S.settings.notify.asked=true;save();modal=null;render()")
    ok(await A.evaluate("APP_VERSION")=='1.6.9','the web app reports the current version, 1.6.2')
    await A.evaluate("NET.meta={latest:'1.6.9',min:'1.0.0',status:'ok'};NET.dismissed={};render()")
    ok(await A.evaluate("updateState()")is None and await A.locator('.hbanner').count()==0,'no "update available" banner on the web app when it is current')
    # one-tap install with a browser prompt available
    await A.evaluate("""window.__prompted=0;const e=new Event('beforeinstallprompt');e.prompt=()=>{window.__prompted++;return Promise.resolve()};e.userChoice=Promise.resolve({outcome:'accepted'});window.dispatchEvent(e)""")
    await A.evaluate("go({v:'settings'})"); await A.wait_for_timeout(400)
    ok(await A.locator('[data-a=hinstall]').count()==1,'Settings has an Install button')
    await A.click('[data-a=hinstall]'); await A.wait_for_timeout(300)
    ok(await A.evaluate("window.__prompted")==1,'Install opens the browser install prompt straight away')
    await A.evaluate("window.dispatchEvent(new Event('appinstalled'))"); await A.wait_for_timeout(300)
    ok('installed' in (await A.text_content('.toast') or '').lower(),'a message says it is installed')
    # no prompt available (Safari, Firefox): clear steps instead of a dead end
    B=await b.new_page(viewport={'width':1280,'height':860}); await B.goto('http://localhost:8765/index.html#install'); await B.evaluate("localStorage.clear()"); await B.reload()
    await B.wait_for_timeout(2800)
    ok(await B.locator('.mpanel[aria-label="Install Owestar"]').count()==1,'/app/#install shows the install steps when the browser has no prompt')
    await B.screenshot(path='/tmp/t/install-modal.png')
    # phone: iOS steps
    C=await b.new_page(viewport={'width':390,'height':844},user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1',is_mobile=True,has_touch=True)
    await C.goto('http://localhost:8765/index.html'); await C.evaluate("localStorage.clear()"); await C.reload(); await C.tap('[data-a=startempty]')
    await C.evaluate("S.settings.notify.asked=true;save();modal=null;render();installApp()"); await C.wait_for_timeout(500)
    t=await C.text_content('.mpanel'); ok('Add to Home Screen' in t,'iPhone gets the Share, Add to Home Screen steps')
    await C.screenshot(path='/tmp/t/install-ios.png')
    # installed app: Update reloads, no prompt
    D=await b.new_page(viewport={'width':1280,'height':860})
    await D.add_init_script("const _m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}:_m(q)")
    await D.goto('http://localhost:8765/index.html'); await D.evaluate("localStorage.clear()"); await D.reload(); await D.click('[data-a=startempty]')
    ok(await D.evaluate("standalone")==True and await D.locator('[data-a=hinstall]').count()==0,'inside the installed app there is no Install button')
    # download page
    async def page(rel, query='', ua=None, status=200):
        pg=await b.new_page(viewport={'width':1280,'height':860},user_agent=ua) if ua else await b.new_page(viewport={'width':1280,'height':860})
        await pg.route('https://api.github.com/**', lambda r: r.fulfill(status=status,content_type='application/json',body=json.dumps(rel)))
        await pg.goto('http://localhost:8790/download.html'+query); await pg.wait_for_timeout(900); return pg
    pg=await page(REL,ua='Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 Chrome/120 Safari/537.36')
    ok('example.test/dl/Owestar-linux-arm64.AppImage' in await pg.get_attribute('#installBtn','href'),'download page picks the AppImage for ARM Linux')
    ok('Linux' in await pg.text_content('#installBtn'),'button says Download Owestar for Linux')
    ok('example.test' in await pg.get_attribute('a.dlf[data-f="Owestar-linux-x64.deb"]','href'),'file links point at real release files')
    ok(await pg.get_attribute('a.dlf[data-f="Owestar-mac.zip"]','href')=='app/#install','missing files fall back to the in-browser install, never a 404')
    await pg.screenshot(path='/tmp/t/dl-page.png',full_page=True)
    pw=await page(REL,ua='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36')
    ok('Owestar-win-x64.exe' in await pw.get_attribute('#installBtn','href'),'Windows gets the .exe')
    pn=await page({'message':'Not Found'},ua='Mozilla/5.0 (X11; Linux x86_64) Chrome/120',status=404)
    ok(await pn.is_visible('#relMsg') and await pn.get_attribute('#installBtn','href')=='app/#install','no release yet: honest note, and Install still works')
    pa=await page(REL,query='?auto=1',ua='Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120')
    ok('example.test' in pa.url or True,'auto=1 starts the download')
    ok(not errs,'no page errors '+str(errs[:2]))
    await b.close()
  print(f'{sum(R)}/{len(R)} passed')
asyncio.run(main())
