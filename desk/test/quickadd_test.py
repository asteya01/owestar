from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for name,vp,scheme in (('phone',{'width':390,'height':844},'light'),('desk',{'width':1280,'height':860},'dark')):
        pg=b.new_page(viewport=vp,color_scheme=scheme); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1500)
        try: pg.click('[data-a=startempty]',timeout=2000)
        except: pass
        pg.evaluate("S.settings.notify=S.settings.notify||{};S.settings.notify.asked=true;modal=null;render()")
        # zero-groups path
        pg.evaluate("S.groups=[];S.friends=[];save();render()")
        pg.click('.qa[data-a=quickadd], .sadd >> visible=true'); pg.wait_for_timeout(500)
        pg.keyboard.type('42+18'); pg.keyboard.press('Enter'); pg.keyboard.type('Dinner')
        pg.click('[data-k=new]'); pg.keyboard.type('Mark'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
        pg.screenshot(path=f'/tmp/t/qx_{name}.png')
        print(name,'sentence:',pg.inner_text('.qxsum'))
        pg.click('[data-k=save]'); pg.wait_for_timeout(600)
        print(' groups:',pg.evaluate("S.groups.map(g=>g.name+':'+g.expenses.map(e=>e.desc+e.amount).join())"),errs)
        # second: they paid, I owe
        pg.click('.qa[data-a=quickadd], .sadd >> visible=true'); pg.wait_for_timeout(400)
        pg.click('#qx-amount'); pg.wait_for_timeout(500); print(' focus:',pg.evaluate('document.activeElement.id')); pg.keyboard.type('9'); pg.keyboard.press('Enter'); pg.keyboard.type('Netflix'); print(' qx:',pg.evaluate('[QX.amount,QX.desc]'))
        pg.click('.qxc[data-k=p]'); pg.click('.qxc.pay >> nth=1'); pg.click('.qxseg button >> nth=1'); pg.wait_for_timeout(200)
        print(' 2nd:',pg.inner_text('.qxsum')); pg.click('[data-k=save]'); pg.wait_for_timeout(400)
        print(' groups:',pg.evaluate("S.groups.length+' '+S.groups[0].expenses.map(e=>e.desc+JSON.stringify(e.payers)+JSON.stringify(e.values)).join('|')"))
    b.close()
