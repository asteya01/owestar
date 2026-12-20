"""Friends: add one, two or many; Locks that need everyone's yes (shared + keep-me-honest); enforcement; merge; demo button."""
from playwright.sync_api import sync_playwright
res = []
def check(n, c): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + n)
SEED = "{const d=demo();S.groups=d.groups;S.friends=d.friends;S.bills=d.bills;S.mine=d.mine||S.mine};S.settings.notify.asked=true;S.settings.style='quiet';save();modal=null;sheet=null;go({v:'friends'});render()"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for name, vp in (('desktop', {'width': 1280, 'height': 860}), ('phone', {'width': 390, 'height': 844})):
        pg = b.new_page(viewport=vp); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:8765/index.html'); pg.evaluate("localStorage.clear()"); pg.reload()
        pg.click('[data-a=startempty]'); pg.evaluate(SEED); pg.wait_for_timeout(400)
        check(f'{name}: Friends has Add friends + Locks card', pg.locator('[data-l=addfriends]').count() >= 1 and pg.locator('#lk-card').count() == 1)
        if name == 'desktop':
            check('desktop: Locks card sits in the right column', pg.evaluate("(()=>{const c=document.getElementById('lk-card').getBoundingClientRect(),l=document.querySelector('.card.flush').getBoundingClientRect();return c.left>l.right-4})()"))
        pg.screenshot(path=f'/tmp/t/locks_friends_{name}.png')
        # ---- add many with a group
        pg.click('[data-l=addfriends] >> nth=0'); pg.wait_for_timeout(300)
        pg.fill('#af-text', 'Mia, Noah\nZoe'); pg.wait_for_timeout(100)
        check(f'{name}: three chips as you type', pg.locator('#af-chips .lk-chip').count() == 3)
        pg.click('[data-l=afgroup]'); pg.wait_for_timeout(200)
        check(f'{name}: group name suggested', pg.input_value('#af-gname') == 'You & 3 friends')
        pg.screenshot(path=f'/tmp/t/locks_add_{name}.png')
        n0 = pg.evaluate("S.friends.length"); g0 = pg.evaluate("S.groups.length")
        pg.click('#af-go'); pg.wait_for_timeout(500)
        check(f'{name}: 3 friends added', pg.evaluate("S.friends.length") == n0 + 3)
        check(f'{name}: group made with 4 members', pg.evaluate("S.groups.length") == g0 + 1 and pg.evaluate("S.groups[0].members.length") == 4)
        # ---- just one
        pg.click('[data-l=addfriends] >> nth=0'); pg.wait_for_timeout(250); pg.fill('#af-text', 'Ava'); pg.click('#af-go'); pg.wait_for_timeout(400)
        check(f'{name}: one friend, no group', pg.evaluate("!!friendByName('Ava')") and pg.evaluate("S.groups.length") == g0 + 1)
        # duplicates not added twice
        pg.click('[data-l=addfriends] >> nth=0'); pg.wait_for_timeout(250); pg.fill('#af-text', 'ava, AVA, Sam'); pg.wait_for_timeout(100)
        check(f'{name}: duplicates and known friends are flagged', pg.locator('#af-chips .lk-chip').count() == 2 and 'already a friend' in pg.inner_text('#af-chips'))
        pg.evaluate("modal=null;render()")
        # ---- shared lock: wizard
        pg.click('[data-l=new] >> nth=0'); pg.wait_for_timeout(300)
        check(f'{name}: Send disabled until someone is chosen', pg.locator('[data-l=send]').is_disabled())
        pg.click('[data-l=who][data-n=Mia]'); pg.click('[data-l=who][data-n=Noah]'); pg.wait_for_timeout(150)
        check(f'{name}: group picked automatically', 'You & 3 friends' in pg.inner_text('.lkbody'))
        pg.click('[data-l=what][data-k=pay]'); pg.click('[data-l=len][data-k="1w"]'); pg.fill('#lk-note', 'Trip money'); pg.wait_for_timeout(100)
        pg.screenshot(path=f'/tmp/t/locks_new_{name}.png')
        pg.click('[data-l=send]'); pg.wait_for_timeout(800)
        gid = pg.evaluate("S.groups[0].id")
        st = pg.evaluate("(()=>{const g=S.groups[0],l=g.locks[0];return [lkState(l),l.what.join(),l.parties.length,!!l.ends,l.note]})()")
        check(f'{name}: lock waits for a yes', st[0] == 'pending' and st[1] == 'add,edit,delete' and st[2] == 3 and st[3] and st[4] == 'Trip money')
        check(f'{name}: nothing is locked before everyone agrees', pg.evaluate("lkBlock(S.groups[0],'add')===null"))
        check(f'{name}: detail sheet opens with hand-over options', pg.locator('[data-l=hand]').count() == 2)
        pg.screenshot(path=f'/tmp/t/locks_detail_{name}.png')
        # hand over to Mia: yes; Noah: no then change mind? Noah answers yes
        pg.click('[data-l=hand][data-as] >> nth=0'); pg.wait_for_timeout(250)
        check(f'{name}: hand-over screen names the person', 'Pass the phone to' in pg.inner_text('.wowp'))
        pg.click('[data-l=handyes]'); pg.wait_for_timeout(300)
        check(f'{name}: one yes is not enough', pg.evaluate("lkState(S.groups[0].locks[0])")=='pending')
        pg.evaluate("lkApprove(S.groups[0].id,S.groups[0].locks[0].id,S.groups[0].members[2].id,'phone')"); pg.wait_for_timeout(200)
        check(f'{name}: everyone said yes, lock is on', pg.evaluate("lkState(S.groups[0].locks[0])")=='active')
        # enforcement (me = first member, in the lock)
        pg.evaluate("modal=null;go({v:'group',g:S.groups[0].id});render()"); pg.wait_for_timeout(300)
        check(f'{name}: group shows lock strip', pg.locator('.lk-strip').count() == 1)
        pg.evaluate("openAdd(S.groups[0])"); pg.wait_for_timeout(300)
        check(f'{name}: add expense is blocked', 'is locked' in pg.inner_text('.wowp') and pg.evaluate("route.v")=='group')
        pg.evaluate("modal=null;render()")
        n = pg.evaluate("S.groups[0].expenses.length")
        pg.evaluate("S.groups[0].expenses.push({id:'x1',desc:'Old',amount:500,payers:{[S.groups[0].members[0].id]:500},type:'equal',values:Object.fromEntries(S.groups[0].members.map(m=>[m.id,1])),date:Date.now(),cat:'general'});save();render()")
        pg.evaluate("openAdd(S.groups[0], S.groups[0].expenses[0])"); pg.wait_for_timeout(250)
        check(f'{name}: edit is blocked', 'is locked' in pg.inner_text('.wowp'))
        pg.evaluate("modal=null;render()")
        PAY = "modal={kind:'pay',amount:'5',parts:[{g:S.groups[0].id,from:S.groups[0].members[0].id,to:S.groups[0].members[1].id,amount:500}],method:'other',note:''};recordPayment()"
        pg.evaluate("S.groups[0].locks[0].what.push('pay')"); pg.evaluate(PAY); pg.wait_for_timeout(250)
        check(f'{name}: recording a payment is blocked when payments are locked', pg.evaluate("S.groups[0].expenses.filter(e=>e.settle).length")==0 and 'is locked' in pg.inner_text('.wowp'))
        pg.evaluate("modal=null;S.groups[0].locks[0].what=S.groups[0].locks[0].what.filter(k=>k!=='pay');render()")
        pg.evaluate(PAY); pg.wait_for_timeout(250)
        check(f'{name}: payments still go through when not locked', pg.evaluate("S.groups[0].expenses.filter(e=>e.settle).length")==1)
        pg.evaluate("modal=null;render()")
        # unlock needs everyone
        pg.evaluate("lkAskUnlock(S.groups[0].id,S.groups[0].locks[0].id,me(S.groups[0]))"); pg.wait_for_timeout(200)
        check(f'{name}: asking to unlock alone does not unlock', pg.evaluate("lkState(S.groups[0].locks[0])")=='active')
        pg.evaluate("{const g=S.groups[0],l=g.locks[0];g.members.slice(1).forEach(m=>{(l.unlock=l.unlock||{})[m.id]=Date.now()})}"); pg.wait_for_timeout(100)
        check(f'{name}: everyone agreeing unlocks it', pg.evaluate("lkState(S.groups[0].locks[0])")=='ended' and pg.evaluate("lkBlock(S.groups[0],'add')===null"))
        # ---- keep me honest: friend holds key to my add
        pg.evaluate("go({v:'friends'});render()"); pg.wait_for_timeout(250)
        pg.click('[data-l=new] >> nth=0'); pg.wait_for_timeout(250); pg.click('[data-l=kind][data-k=keeper]'); pg.click('[data-l=dir][data-k=me]'); pg.click('[data-l=who][data-n=Ava]'); pg.wait_for_timeout(150)
        check(f'{name}: keeper lets only one friend be picked', pg.evaluate("LK.d.names.length")==1)
        pg.click('[data-l=what][data-k=edit]'); pg.click('[data-l=what][data-k=delete]'); pg.click('[data-l=what][data-k=pay]'); pg.click('[data-l=send]'); pg.wait_for_timeout(700)
        g = "S.groups.find(x=>x.members.some(m=>m.name==='Ava')&&x.locks)"
        check(f'{name}: keeper group made lazily and lock pending', pg.evaluate(f"(()=>{{const g={g};return !!g&&lkState(g.locks[0])==='pending'&&g.locks[0].kind==='keeper'&&g.locks[0].target===me(g)}})()"))
        pg.evaluate(f"{{const g={g},l=g.locks[0];lkApprove(g.id,l.id,l.keeper,'phone')}}"); pg.wait_for_timeout(200)
        check(f'{name}: after Ava accepts, my Add is locked', pg.evaluate(f"lkBlock({g},'add')!==null && lkBlock({g},'edit')===null") )
        # target asks, keeper approves
        pg.evaluate(f"{{const g={g},l=g.locks[0];modal=null;lkAskUnlock(g.id,l.id,me(g))}}"); pg.wait_for_timeout(150)
        check(f'{name}: asking does not unlock a keeper lock', pg.evaluate(f"lkState({g}.locks[0])")=='active' and pg.evaluate(f"lkUnlockAsks({g}).length")==0)
        pg.evaluate(f"{{const g={g},l=g.locks[0];lkAskUnlock(g.id,l.id,l.keeper)}}"); pg.wait_for_timeout(150)
        check(f'{name}: keeper unlocking ends it', pg.evaluate(f"lkState({g}.locks[0])")=='ended')
        # ---- I hold the key for a friend: they decline
        pg.evaluate("lkNew();LK.d.kind='keeper';LK.d.dir='them';LK.d.names=['Zoe'];LK.d.what=['add'];lkSend()"); pg.wait_for_timeout(600)
        z = "S.groups.find(x=>x.locks&&x.locks.some(l=>l.kind==='keeper'&&l.target!==me(x)))"
        pg.evaluate(f"{{const g={z},l=g.locks.find(l=>l.target!==me(g));lkDecline(g.id,l.id,l.target)}}")
        check(f'{name}: a decline cancels the lock and locks nothing', pg.evaluate(f"(()=>{{const g={z},l=g.locks.find(l=>l.target!==me(g));return lkState(l)==='declined'&&lkBlock(g,'add')===null}})()"))
        # ---- merge: other device's yes arrives
        merged = pg.evaluate("""(()=>{const g={id:'mg',name:'M',members:[{id:'a',name:'You'},{id:'b',name:'Bo'}],expenses:[],share:{k:'k',s:'s',rev:1},upd:5,locks:[{id:'L1',kind:'shared',what:['add'],by:'a',parties:['a','b'],approvals:{a:1},created:1,ends:0,note:''}]};
          S.groups.push(g);S.mine=S.mine||{};
          const R={group:{id:'mg',name:'M',members:g.members,expenses:[],upd:9,locks:[{id:'L1',kind:'shared',what:['add'],by:'a',parties:['a','b'],approvals:{b:2},created:1,ends:0,note:''}]},tomb:{}};
          const m=gsMerge(g,R);return [lkState(m.locks[0]),Object.keys(m.locks[0].approvals).length, m.name]})()""")
        check(f'{name}: merging two devices unions the votes', merged == ['active', 2, 'M'])
        check(f'{name}: no page errors', not errs)
        if errs: print(errs)
        # phone/desktop screenshots with a live lock, light + dark
        pg.evaluate("go({v:'friends'});render()"); pg.wait_for_timeout(500)
        pg.screenshot(path=f'/tmp/t/locks_live_{name}.png')
        pg.evaluate("document.documentElement.classList.add('dark');S.settings.theme='dark';applyTheme&&applyTheme();render()"); pg.wait_for_timeout(500)
        pg.screenshot(path=f'/tmp/t/locks_live_{name}_dark.png')
        pg.close()
    # ---- demo end card
    pg = b.new_page(viewport={'width': 390, 'height': 844}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.evaluate("localStorage.clear()"); pg.reload(); pg.click('[data-a=startempty]'); pg.wait_for_timeout(300)
    pg.evaluate("demoStart(false)"); pg.wait_for_timeout(500); pg.evaluate("demoGo(DEMO_STEPS.length-1)"); pg.wait_for_timeout(700)
    check('demo: last step is about friends and locks', 'Add friends' in pg.inner_text('.demo-card') and pg.evaluate("route.v")=='friends')
    pg.evaluate("demoGo(DEMO_STEPS.length)"); pg.wait_for_timeout(500)
    check('demo: end card says Add friends', pg.locator('[data-d=friends]').count()==1)
    pg.screenshot(path='/tmp/t/locks_demo_end.png')
    pg.click('[data-d=friends]'); pg.wait_for_timeout(1400)
    check('demo: tap takes you to Friends with the add sheet open', pg.evaluate("route.v")=='friends' and pg.locator('#af-text').count()==1 and not pg.evaluate("DEMO.on"))
    check('demo: no page errors', not errs)
    # ---- preview: the others answer for themselves
    pg2 = b.new_page(viewport={'width': 390, 'height': 844}); pg2.add_init_script("window.__PRO_PREVIEW=true")
    pg2.goto('http://localhost:8765/index.html'); pg2.evaluate("localStorage.clear()"); pg2.reload(); pg2.click('[data-a=startempty]')
    pg2.evaluate(SEED); pg2.wait_for_timeout(300)
    pg2.evaluate("lkNew();LK.d.names=['Sam'];lkSend()"); pg2.wait_for_timeout(500)
    check('preview: starts waiting', pg2.evaluate("S.groups.some(g=>(g.locks||[]).some(l=>lkState(l)==='pending'))"))
    pg2.wait_for_timeout(3400)
    check('preview: Sam answers and the lock turns on', pg2.evaluate("S.groups.some(g=>(g.locks||[]).some(l=>lkState(l)==='active'))"))
    b.close()
print(f'{sum(res)}/{len(res)}')
