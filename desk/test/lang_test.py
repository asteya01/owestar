"""Auto language: type in another language and the app follows (with Undo), then back to English restores everything."""
from playwright.sync_api import sync_playwright
ok = []
def chk(n, c): ok.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 860}, locale='en-US'); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto('http://localhost:8765/'); pg.wait_for_timeout(1300)
    pg.evaluate("S.settings.notify=S.settings.notify||{};S.settings.notify.asked=true;save();LANG.code")
    det = pg.evaluate("""(()=>{const t={es:'Pagué la cena de anoche con todos los amigos',fr:'Je dois de l’argent à Marc pour le dîner de hier',de:'Ich habe gestern das Abendessen für alle bezahlt',pt:'Eu paguei o jantar de ontem para todos os amigos',it:'Ho pagato la cena di ieri per tutti gli amici',ja:'昨日の夕食代を払いました',zh:'我昨天付了大家的晚餐钱',ko:'어제 저녁 식사 비용을 냈어요',ru:'Я заплатил за вчерашний ужин для всех',hi:'मैंने कल रात के खाने के पैसे दिए',en:'I paid for the dinner last night with everyone',nl:'Ik heb gisteren het avondeten voor iedereen betaald',tr:'Dün akşam yemeğini herkes için ben ödedim'};const o={};for(const k in t){const r=langOf(t[k]);o[k]=r&&r.lang}return o})()""")
    for k, v in det.items(): chk(f'detects {k}' + ('' if v == k else f' (got {v})'), v == k)
    chk('short names do not switch the app', pg.evaluate("langOf('Sam')===null && langOf('Mark')===null && langOf('Lake trip')===null"))
    # real typing in Add expense
    pg.evaluate("go({v:'home'})"); pg.wait_for_timeout(600); pg.evaluate("qxOpen()"); pg.wait_for_timeout(700)
    pg.locator('#qx-desc').click(); pg.keyboard.type('Pagué la cena de anoche con todos los amigos', delay=8); pg.wait_for_timeout(1200)
    chk('typing Spanish switches the app to Spanish', pg.evaluate("LANG.code==='es' && S.settings.lang==='es'"))
    chk('the sheet is now in Spanish', 'Añadir gasto' in pg.inner_text('body') or 'Nuevo gasto' in pg.inner_text('body'))
    chk('what you typed is untouched', pg.input_value('#qx-desc') == 'Pagué la cena de anoche con todos los amigos')
    chk('page stays focused for typing', pg.evaluate("document.activeElement.id")=='qx-desc')
    chk('Undo toast shown', pg.locator('.toast').count() >= 1)
    # back to English
    pg.evaluate('ldLast=0'); pg.locator('#qx-desc').fill(''); pg.locator('#qx-desc').click(); pg.keyboard.type('I paid for the dinner last night with everyone', delay=8); pg.wait_for_timeout(1500)
    pg.keyboard.type(' and then we all went home', delay=8); pg.wait_for_timeout(1500)
    chk('typing English switches back and restores the words', pg.evaluate("LANG.code==='en'") and 'Add expense' in pg.inner_text('body') and 'Añadir' not in pg.inner_text('body'))
    # Japanese in one go
    pg.evaluate('ldLast=0'); pg.locator('#qx-desc').fill(''); pg.keyboard.type('昨日の夕食代を払いました', delay=8); pg.wait_for_timeout(1200)
    chk('Japanese switches immediately', pg.evaluate("LANG.code==='ja'") and '支出' in pg.inner_text('body'))
    pg.evaluate("modal=null;sheet=null;render()"); pg.wait_for_timeout(600)
    chk('screens stay translated after a redraw', '設定' in pg.inner_text('body') or '友だち' in pg.inner_text('body'))
    # undo
    pg.evaluate("setLang('en');S.settings.lang='en';ldLast=0;langAutoSwitch('ru')"); pg.wait_for_timeout(300)
    chk('Russian applied', pg.evaluate("LANG.code==='ru'"))
    pg.locator('.toast button').first.click(); pg.wait_for_timeout(400)
    chk('Undo puts the language back', pg.evaluate("LANG.code==='en'"))
    # setting off
    pg.evaluate("S.settings.langAuto=false;ldLast=0"); pg.evaluate("go({v:'home'})"); pg.wait_for_timeout(500); pg.evaluate("qxOpen()"); pg.wait_for_timeout(600)
    pg.locator('#qx-desc').click(); pg.keyboard.type('Pagué la cena de anoche con todos los amigos', delay=5); pg.wait_for_timeout(1200)
    chk('switch off: typing does not change the language', pg.evaluate("LANG.code==='en'"))
    pg.evaluate("S.settings.langAuto=true;modal=null;sheet=null;go({v:'settings'})"); pg.wait_for_timeout(700)
    chk('Settings has the switch', pg.locator('[data-a=langauto]').count() == 1)
    chk('no page errors', not errs)
    b.close()
print(sum(ok), '/', len(ok))
