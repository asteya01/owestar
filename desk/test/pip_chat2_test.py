# Pip conversation: context, yes/no, "did you mean", follow-up suggestions
from playwright.sync_api import sync_playwright
ok=0;bad=0
def chk(n,c):
    global ok,bad
    if c: ok+=1; print('PASS',n)
    else: bad+=1; print('FAIL',n)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); pg=b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/'); pg.wait_for_timeout(1200)
    pg.evaluate("S.settings.notify={asked:true};S.pipChat=[];save();pcOpen()"); pg.wait_for_timeout(500)
    def ask(t):
        pg.fill('#pipchat input[name=q]',t); pg.keyboard.press('Enter'); pg.wait_for_timeout(1500)
        return pg.evaluate("S.pipChat[S.pipChat.length-1]")
    r=ask('what is the capital of mars'); chk('unknown gets a sensible answer with suggestions', r['r']=='p' and r.get('sug'))
    r=ask('yes'); chk('"yes" after an unknown shows what Pip can do', 'what i can do' in r['t'].lower() and r.get('sug'))
    r=ask('no'); chk('"no" is understood', 'no problem' in r['t'].lower() or 'okay' in r['t'].lower())
    r=ask('whats my balance'); chk('balance answered', 'owed' in r['t'] or 'square' in r['t'])
    chk('balance has follow-up suggestions', bool(r.get('sug')))
    r=ask('how do i send money to sam'); chk('pay topic understood', 'Owe & pay' in r['t'])
    r=ask('how many expenses did i spent on food bill'); chk('no crash on odd question', r['r']=='p')
    r=ask('lunch 24 paid by me'); chk('expense card', bool(r.get('card')))
    r=ask('no'); chk('"no" cancels the pending card', 'add it' in r['t'].lower() or 'scrapped' in r['t'].lower())
    r=ask('biggest expense'); chk('biggest expense', 'biggest' in r['t'].lower() or 'No expenses' in r['t'])
    r=ask('last expense'); chk('last expense', 'latest' in r['t'].lower() or 'No expenses' in r['t'])
    r=ask('i owe sam 5 for coffee'); chk('IOU still works', bool(r.get('card')))
    r=ask('yes'); chk('"yes" adds the pending IOU', 'done' in r['t'].lower())
    pg.screenshot(path='/tmp/t/pip2.png')
    chk('quick reply buttons render', pg.locator('#pipchat .pcsug .pcchip').count()>0)
    pg.locator('#pipchat .pcsug .pcchip').first.click(); pg.wait_for_timeout(1500)
    chk('tapping a quick reply sends it', pg.evaluate("S.pipChat[S.pipChat.length-2].r")=='u')
    chk('no page errors', not errs)
    print(ok,'/',ok+bad); b.close()
