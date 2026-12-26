"""App side of the growth features, phone and desktop: opt-in anonymous stats (PostHog), Say it (voice), Read it sharper (GPU receipts).
Needs the dev servers (dev-servers.sh): app :8765, server :8787 (with fake Deepgram / Modal / PostHog on :8815)."""
import json, secrets
from playwright.sync_api import sync_playwright
res = []; LOG = '/tmp/t/growth/calls.jsonl'
def check(n, c): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n)
def until(pg, js, ms=12000):
    for _ in range(ms // 150):
        if pg.evaluate(js): return True
        pg.wait_for_timeout(150)
    return False
def calls(k=None): return [c for c in (json.loads(l) for l in open(LOG).read().strip().split('\n') if l) if k is None or c['k'] == k]
PH = "window.__PH_TEST=true;window.__PH_CFG={key:'phc_testtesttesttesttest',host:'http://127.0.0.1:8815'}"
def fresh(b, vp, ph=True, pro=False):
    ctx = b.new_context(viewport=vp, permissions=['microphone', 'camera']); ip = f'10.{secrets.randbelow(250)}.{secrets.randbelow(250)}.{secrets.randbelow(250)}'
    ctx.route('**/localhost:8787/**', lambda r: r.continue_(headers={**r.request.headers, 'cf-connecting-ip': ip}))   # a different "network" for every test page, added below the browser's CORS check
    pg = ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    if ph: pg.add_init_script(PH)
    if pro: pg.add_init_script('window.__PRO_PREVIEW=true')
    pg.goto('http://localhost:8765/index.html'); pg.evaluate("localStorage.clear()"); pg.reload(); pg.click('[data-a=startempty]')
    pg.evaluate("S.settings.notify.asked=true;S.settings.style='quiet';S.settings.chatServer='http://localhost:8787';S.groups=[];S.bills=[];S.friends=[];S.friends.push({id:'f1',name:'Sam',email:'',phone:'',pay:{}},{id:'f2',name:'Priya',email:'',phone:'',pay:{}});save();modal=null;render()")
    return pg
def add_two(pg):
    for d in ('Pizza', 'Tacos'):
        pg.evaluate("qxOpen({amount:'10',desc:'%s',sel:[{k:'p',v:'Sam'}]})" % d); pg.wait_for_timeout(250); pg.evaluate("qxSave()"); pg.wait_for_timeout(400)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'])
    for name, vp in (('phone', {'width': 390, 'height': 844}), ('desktop', {'width': 1280, 'height': 860})):
        # ================= anonymous stats =================
        pg = fresh(b, vp); n0 = len(calls('ph'))
        pg.evaluate("go({v:'settings'})"); pg.wait_for_timeout(300); pg.evaluate("go({v:'home'})"); add_two(pg); pg.evaluate("phFlush(false)"); pg.wait_for_timeout(500)
        check(f'{name}: nothing is sent before anyone says yes', len(calls('ph')) == n0 and pg.evaluate("S.settings.stats") is None)
        check(f'{name}: after real use, one friendly question appears', until(pg, "document.body.textContent.includes('Help make Owestar better')", 15000))
        pg.wait_for_timeout(600); pg.screenshot(path=f'/tmp/t/growth_ask_{name}.png')
        pg.click('[data-gr=no]'); pg.wait_for_timeout(300)
        check(f'{name}: "No thanks" is remembered and nothing is sent', pg.evaluate("S.settings.stats") is False and len(calls('ph')) == n0)
        pg.evaluate("go({v:'settings'})"); pg.wait_for_timeout(400)
        check(f'{name}: Settings has the switch, off', pg.evaluate("document.querySelector('[data-gr=toggle]')?.getAttribute('aria-pressed')") == 'false')
        pg.click('[data-gr=toggle]'); pg.wait_for_timeout(300)
        check(f'{name}: switching it on works', pg.evaluate("S.settings.stats") is True)
        pg.evaluate("go({v:'home'})"); pg.wait_for_timeout(200)
        pg.evaluate("qxOpen({amount:'87.65',desc:'Secret birthday cake',sel:[{k:'p',v:'Priya'}]})"); pg.wait_for_timeout(250); pg.evaluate("qxSave()"); pg.wait_for_timeout(400)
        pg.evaluate("needPro('voice')"); pg.wait_for_timeout(200); pg.evaluate("modal=null;render()")
        pg.evaluate("phTrack('hack',{desc:'Secret birthday cake'});phTrack('feature',{feature:'Secret birthday cake',desc:'Priya',n:3});phFlush(false)"); pg.wait_for_timeout(700)
        sent = [e for c in calls('ph')[n0:] for e in (c['body'] or {}).get('batch', [])]; raw = json.dumps(calls('ph')[n0:])
        evs = [e['event'] for e in sent]
        check(f'{name}: expense, screen and paywall events arrive', 'expense_added' in evs and 'screen' in evs and 'paywall' in evs)
        pe = next(e for e in sent if e['event'] == 'expense_added')['properties']
        check(f'{name}: events are anonymous (no profile, no IP, random id, plan and platform only)', pe.get('$process_person_profile') is False and pe.get('$ip') is None and pe['platform'] == 'web' and pe['tier'] == 'free' and len(sent[0]['distinct_id']) == 32 and all((c['body'] or {}).get('api_key') == 'phc_testtesttesttesttest' for c in calls('ph')[n0:]))
        check(f'{name}: no amounts, names or descriptions ever leave', not any(s in raw for s in ('Secret', 'cake', '87.65', 'Priya', 'Sam', 'Pizza', 'Tacos')))
        check(f'{name}: unknown events and fields are dropped', 'hack' not in evs and not any(len(e['properties'].get('feature', '')) > 24 for e in sent if e['event'] == 'feature') and 'desc' not in raw)
        check(f'{name}: the paywall event says which feature', any(e['event'] == 'paywall' and e['properties'].get('feature') == 'voice' for e in sent))
        pg.evaluate("go({v:'settings'})"); pg.wait_for_timeout(400); pg.click('[data-gr=view]'); pg.wait_for_timeout(300)
        t = pg.inner_text('.phlist'); check(f'{name}: "See what is sent" lists what was sent', 'expense_added' in t and 'paywall' in t)
        pg.screenshot(path=f'/tmp/t/growth_view_{name}.png'); pg.evaluate("modal=null;render()")
        i1 = pg.evaluate("localStorage.getItem('owestar.ph.id')"); pg.evaluate("go({v:'settings'})"); pg.wait_for_timeout(300); pg.click('[data-gr=toggle]'); pg.wait_for_timeout(300)
        n1 = len(calls('ph')); pg.evaluate("phTrack('feature',{feature:'x'});phFlush(true)"); pg.wait_for_timeout(500)
        check(f'{name}: switching off stops everything and forgets the random id', pg.evaluate("S.settings.stats") is False and len(calls('ph')) == n1 and pg.evaluate("localStorage.getItem('owestar.ph.id')") is None and pg.evaluate("PH.q.length") == 0 and i1)
        check(f'{name}: no page errors (stats)', not pg.errs)
        pg.context.close()
        # stays dormant without a key
        pg = fresh(b, vp, ph=False); add_two(pg); pg.wait_for_timeout(1800)
        pg.evaluate("go({v:'settings'})"); pg.wait_for_timeout(300)
        check(f'{name}: with no PostHog key there is no question, no switch and nothing sent', pg.evaluate("phOn()") is False and pg.locator('[data-gr=toggle]').count() == 0 and 'Help make Owestar better' not in pg.inner_text('body'))
        pg.context.close()

        # ================= Say it =================
        pg = fresh(b, vp, ph=False)
        pg.evaluate("go({v:'home'})"); pg.wait_for_timeout(300)
        check(f'{name}: Home has a Say it tile', pg.locator('[data-sp=say]').count() >= 1)
        pg.evaluate("qxOpen()"); pg.wait_for_timeout(300)
        check(f'{name}: Add expense has a mic button', pg.locator('.mpanel [data-sp=say]').count() == 1)
        pg.click('.mpanel [data-sp=say]'); pg.wait_for_timeout(350)
        check(f'{name}: the mic sheet opens with examples', 'Tap and say it' in pg.inner_text('.spk') and 'Dinner 45 with Sam' in pg.inner_text('.spk'))
        pg.screenshot(path=f'/tmp/t/speak_idle_{name}.png')
        pg.click('[data-sp=mic]'); pg.wait_for_timeout(1700)
        check(f'{name}: it listens (level ring, stop button)', pg.locator('#sp-ring').count() == 1 and 'Listening' in pg.inner_text('.spk'))
        pg.screenshot(path=f'/tmp/t/speak_rec_{name}.png')
        pg.click('[data-sp=stop]'); pg.wait_for_selector('#sp-text', timeout=12000)
        check(f'{name}: the words come back and can be corrected', 'dinner' in pg.input_value('#sp-text') and '2 of 3 left' in pg.inner_text('.spk'))
        dg = calls('dg')[-1]; check(f'{name}: Sam and Priya are sent as key terms', dg['q'].get('keyterm') == ['Sam', 'Priya'] or sorted(dg['q'].get('keyterm', [])) == ['Priya', 'Sam'])
        pg.fill('#sp-text', 'Dinner $45 with Sam, I paid'); pg.wait_for_timeout(150)
        check(f'{name}: what it understood is shown', pg.inner_text('.spk-sum').startswith('$45.00 · Dinner · with Sam'))
        pg.screenshot(path=f'/tmp/t/speak_text_{name}.png')
        pg.click('[data-sp=use]'); pg.wait_for_timeout(400)
        check(f'{name}: it opens Add expense already filled in (nothing saved yet)', pg.evaluate("QX.amount==='45'&&QX.desc==='Dinner'&&QX.sel.some(s=>s.v==='Sam')&&QX.payer==='me'") and pg.evaluate("S.groups.every(g=>g.expenses.length===0)"))
        pg.screenshot(path=f'/tmp/t/speak_qx_{name}.png'); pg.evaluate("modal=null;render()")
        cases = [("Sam paid 12.50 for coffee", '12.50', 'Coffee', ['Sam'], 'sam', 'split'), ("I covered Priya for lunch 18 dollars 40", '18.40', 'Lunch', ['Priya'], 'me', 'covered'),
                 ("uber 23 with Priya and Sam", '23', 'Uber', ['Priya', 'Sam'], 'me', 'split'), ("Groceries 62.30 with Dana", '62.30', 'Groceries', ['Dana'], 'me', 'split'), ("Dinner $45 with Sam, I paid", '45', 'Dinner', ['Sam'], 'me', 'split')]
        for txt, amt, desc, names, payer, mode in cases:
            r = pg.evaluate("p=>{const x=spParse(p);return [x.amount,x.desc,x.names.slice().sort(),x.payer,x.mode]}", txt)
            check(f'{name}: understands "{txt}"', r == [amt, desc, sorted(names), payer, mode])
        pg.evaluate("spOpen()"); pg.wait_for_timeout(200); pg.evaluate("void (navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('x','NotAllowedError')))"); pg.click('[data-sp=mic]'); pg.wait_for_timeout(400)
        check(f'{name}: a blocked microphone gets a clear message', 'can’t use the microphone' in pg.inner_text('.spk')); pg.evaluate("modal=null;render()")
        pg.evaluate("spOpen()"); pg.wait_for_timeout(150); pg.click('[data-sp=cancel]'); pg.wait_for_timeout(200)
        check(f'{name}: closing the sheet stops the microphone', pg.evaluate("modal===null&&SP.stream===null"))
        check(f'{name}: no page errors (voice)', not pg.errs); pg.context.close()

        # the free allowance runs out -> the Pro question
        pg = fresh(b, vp, ph=False)
        pg.evaluate("S.voiceId='%s';save()" % secrets.token_hex(16))
        for i in range(4):
            pg.evaluate("spOpen()"); pg.wait_for_timeout(150); pg.click('[data-sp=mic]'); pg.wait_for_timeout(1500); pg.click('[data-sp=stop]')
            until(pg, "!!document.querySelector('#sp-text')||document.body.textContent.includes('Say it, don’t type it')", 12000); pg.wait_for_timeout(300)
            if i < 3: pg.evaluate("modal=null;render()")
        t = pg.inner_text('body'); check(f'{name}: the 4th free voice add offers Pro', 'Say it, don’t type it' in t and ('Pro' in t))
        pg.screenshot(path=f'/tmp/t/speak_paywall_{name}.png'); check(f'{name}: no page errors (voice limit)', not pg.errs); pg.context.close()

        # ================= Read it sharper =================
        pg = fresh(b, vp, ph=False)
        pg.evaluate("""()=>{const c=document.createElement('canvas');c.width=900;c.height=1200;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,900,1200);for(let i=0;i<6000;i++){x.fillStyle='rgb('+(Math.random()*255|0)+','+(Math.random()*255|0)+','+(Math.random()*255|0)+')';x.fillRect(Math.random()*900,Math.random()*1200,6,6);}window.__img=c.toDataURL('image/jpeg',.9);}""")
        pg.evaluate("""()=>{S.groups.push({id:'g1',name:'Trip',cur:'$',code:'USD',trip:null,icon:1,color:0,members:[{id:'m0',name:'You'},{id:'m1',name:'Sam'}],expenses:[],payments:[]});S.mine=S.mine||{};S.mine.g1='m0';save();startScan({v:'home'});SC.g='g1';SC.image=window.__img;SC.result={merchant:'',kind:'receipt',items:[{name:'Latte',price:550,who:['m0','m1']}],tax:0,tip:0,fees:0,discount:0,total:9999,engine:'device',raw:''};SC.step='review';stopCamera();render();}""")
        pg.wait_for_timeout(400)
        check(f'{name}: the review step offers "Read it sharper"', pg.locator('[data-gs=go]').count() == 1)
        pg.screenshot(path=f'/tmp/t/gpu_review_{name}.png')
        pg.click('[data-gs=go]'); pg.wait_for_timeout(300)
        check(f'{name}: the first time it asks before sending the photo', 'Send this bill' in pg.inner_text('body') and 'does not keep the photo' in pg.inner_text('body'))
        pg.screenshot(path=f'/tmp/t/gpu_ask_{name}.png'); pg.click('[data-gs=yes]')
        until(pg, "!!document.querySelector('#sc-merchant')&&document.querySelector('#sc-merchant').value==='Corner Cafe'", 15000)
        check(f'{name}: the sharper result fills in merchant, items and total', pg.evaluate("SC.result.engine==='gpu'&&SC.result.items.length===2&&SC.result.total===2370&&SC.result.items.every(i=>i.who.length===2)") and 'sharper reader' in pg.inner_text('body'))
        check(f'{name}: it shows what is left this month', '1 of 2 left' in pg.inner_text('body'))
        mc = calls('modal')[-1]; check(f'{name}: only a shrunk JPEG is sent', mc['type'] == 'image/jpeg' and mc['n'] < 1_200_000)
        pg.screenshot(path=f'/tmp/t/gpu_done_{name}.png')
        pg.click('[data-gs=go]'); pg.wait_for_timeout(2500); pg.click('[data-gs=go]'); pg.wait_for_timeout(2500)
        t = pg.inner_text('body'); check(f'{name}: after the free reads run out, Pro is offered', 'Sharper receipt reading' in t)
        check(f'{name}: no page errors (receipts)', not pg.errs); pg.context.close()
    b.close()
print(f'\n{sum(res)}/{len(res)} passed'); raise SystemExit(0 if all(res) else 1)
