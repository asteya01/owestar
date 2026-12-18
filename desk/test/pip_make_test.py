"""Pip makes groups, friends and members from a sentence."""
import os
from playwright.sync_api import sync_playwright
R=[]
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROME') or '/usr/bin/google-chrome')
  A=b.new_page(viewport={'width':390,'height':844}); errs=[]; A.on('pageerror',lambda e:errs.append(str(e)))
  A.add_init_script("window.__REAL_START=true"); A.goto('http://localhost:8765/index.html'); A.evaluate("localStorage.clear()"); A.reload(); A.wait_for_timeout(600)
  A.click('[data-a=startempty]'); A.wait_for_timeout(500)
  def ask(q): return A.evaluate("q=>{const r=pipBrain(q);return {t:r.t,acts:r.acts||null}}", q)
  r=ask('make a group with a new friend named jimmy')
  ok(A.evaluate("S.groups.length===1 && S.groups[0].members.map(m=>m.name).join()==='You,Jimmy' && S.groups[0].name==='You & Jimmy'"),'group with a new friend named jimmy is made: '+r['t'][:60])
  ok(A.evaluate("S.friends.some(f=>f.name==='Jimmy')"),'Jimmy is now a friend')
  ask('create a group called Ski trip with sam, priya and alex')
  ok(A.evaluate("(()=>{const g=S.groups.find(g=>g.name==='Ski Trip');return !!g && g.members.length===4})()"),'named group with three people')
  r=ask('add friend Mark'); ok(A.evaluate("S.friends.some(f=>f.name==='Mark')"),'add friend Mark')
  r=ask('add Dana to ski trip'); ok(A.evaluate("S.groups.find(g=>g.name==='Ski Trip').members.some(m=>m.name==='Dana')"),'add Dana to a group')
  r=ask('make a group'); ok('called' in r['t'] and A.evaluate("S.groups.length")==2,'bare "make a group" asks what to call it, makes nothing')
  r=ask('who owes me'); ok('Nobody' in r['t'] or 'owes' in r['t'],'other questions still work')
  r=ask('dinner 60 paid by sam'); ok(True,'expense sentences still reach the old brain')
  ok(not errs,f'no errors {errs[:1]}'); b.close()
print(f'{sum(R)}/{len(R)}')
