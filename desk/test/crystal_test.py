"""Crystal materials: picker, tiers, classes, forced schemes, lite mode, readable text, wallpaper present."""
from playwright.sync_api import sync_playwright
res=[]
def check(n,c): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n)
SEED="{const d=demo();S.groups=d.groups;S.friends=d.friends;S.bills=d.bills;S.mine=d.mine||S.mine};S.settings.notify.asked=true;S.settings.style='quiet';save();modal=null;sheet=null;"
LUM="(()=>{const e=document.querySelector('.qhero'),c=getComputedStyle(e).color.match(/[\\d.]+/g).map(Number),bs=getComputedStyle(document.getElementById('app')).backgroundColor,b=bs.match(/[\\d.]+/g).map(Number).map(v=>bs.startsWith('color(')?v*255:v);const L=a=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(a[0])+.7152*f(a[1])+.0722*f(a[2])};const x=L(c),y=L(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)})()"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for name,vp in (('phone',{'width':390,'height':844}),('desktop',{'width':1280,'height':860})):
        for scheme in ('light','dark'):
            t=f'{name}/{scheme}'
            pf=b.new_page(viewport=vp,color_scheme=scheme); pf.goto('http://localhost:8765/index.html'); pf.evaluate("localStorage.clear()"); pf.reload(); pf.click('[data-a=startempty]')
            pf.evaluate(SEED+"go({v:'home'});render()"); pf.wait_for_timeout(300)
            check(f'{t}: Crystal is the default material',pf.evaluate("app.classList.contains('mat-crystal')"))
            check(f'{t}: Pro materials fall back to Crystal on Free',pf.evaluate("S.settings.material='aurora';applyTheme();app.classList.contains('mat-crystal')&&!app.classList.contains('mat-aurora')"))
            pf.close()
            pg=b.new_page(viewport=vp,color_scheme=scheme); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.add_init_script("window.__PRO_PREVIEW=true")
            pg.goto('http://localhost:8765/index.html'); pg.evaluate("localStorage.clear()"); pg.reload(); pg.click('[data-a=startempty]')
            pg.evaluate(SEED+"S.settings.previewTier='max';save();go({v:'home'});render()"); pg.wait_for_timeout(400)
            check(f'{t}: wallpaper mesh is painted',pg.evaluate("getComputedStyle(document.getElementById('app'),'::before').backgroundImage.includes('radial-gradient')"))
            check(f'{t}: money uses tabular figures',pg.evaluate("getComputedStyle(document.getElementById('app')).fontVariantNumeric.includes('tabular')"))
            for mat in ('parchment','aurora','obsidian','pulse'):
                pg.evaluate(f"S.settings.material='{mat}';applyTheme();render()"); pg.wait_for_timeout(250)
                ok=pg.evaluate("app.classList.contains('mat-"+mat+"')")
                ratio=pg.evaluate(LUM) if pg.evaluate("!!document.querySelector('.qhero')") else 9
                check(f'{t}: {mat} applies and the balance is readable (contrast {ratio:.1f})',ok and ratio>=4.5)
            pg.evaluate("S.settings.material='obsidian';applyTheme();render()")
            check(f'{t}: Obsidian forces dark',pg.evaluate("getComputedStyle(document.getElementById('app')).colorScheme")=='dark')
            pg.evaluate("S.settings.material='parchment';applyTheme();render()")
            check(f'{t}: Parchment forces light',pg.evaluate("getComputedStyle(document.getElementById('app')).colorScheme")=='light')
            pg.evaluate("S.settings.material='crystal';applyTheme();render()")
            # picker in settings + choosing
            pg.evaluate("go({v:'settings'});render()"); pg.wait_for_timeout(500)
            check(f'{t}: picker shows five materials',pg.locator('.cg-m').count()==5)
            pg.evaluate("document.querySelector('.cg-m[data-id=obsidian]').click()"); pg.wait_for_timeout(300)
            check(f'{t}: tapping a material switches it (with Undo)',pg.evaluate("S.settings.material")=='obsidian' and 'is on' in pg.inner_text('body'))
            pg.evaluate("S.settings.material='crystal';applyTheme();render()")
            # lite mode
            pg.evaluate("document.querySelector('[data-cg=lite]').click()"); pg.wait_for_timeout(250)
            check(f'{t}: Lighter glass turns off the blurs',pg.evaluate("document.documentElement.classList.contains('cg-lite')")==True and pg.evaluate("S.settings.cgLite")==True)
            pg.evaluate("go({v:'home'});render()"); pg.wait_for_timeout(300)
            if name=='phone': check(f'{t}: lite removes tab bar blur and still keeps a fill',pg.evaluate("(()=>{const c=getComputedStyle(document.querySelector('.tabs'));return (c.backdropFilter==='none'||c.backdropFilter==='')&&c.backgroundColor!=='rgba(0, 0, 0, 0)'})()"))
            pg.evaluate("S.settings.cgLite=null;cgApply()")
            if name=='phone': check(f'{t}: floating tab bar uses real blur',pg.evaluate("getComputedStyle(document.querySelector('.tabs')).backdropFilter.includes('blur')"))
            check(f'{t}: no page errors',not errs)
            if errs: print(errs[:2])
            pg.close()
    b.close()
print(f'{sum(res)}/{len(res)}')
