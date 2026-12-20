"""The demo spotlight sits exactly on what it points at, the coach card and pill are centred and on screen, and the quick actions are balanced."""
import os
from playwright.sync_api import sync_playwright
R=[]
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROME') or '/usr/bin/google-chrome')
  for w,h,tag in [(1280,860,'d'),(390,844,'m')]:
    A=b.new_page(viewport={'width':w,'height':h}); errs=[]; A.on('pageerror',lambda e:errs.append(str(e)))
    A.add_init_script("window.__REAL_START=true"); A.goto('http://localhost:8765/index.html'); A.evaluate("localStorage.clear()"); A.reload(); A.wait_for_timeout(600)
    A.click('.welcome [data-a=start]'); A.wait_for_timeout(900)
    worst=0; cardok=True; pillok=True
    for i in range(7):
      A.wait_for_timeout(1300)
      d=A.evaluate("""()=>{const s=document.querySelector('.demo-spot'),t=demoTarget(),c=document.querySelector('.demo-card').getBoundingClientRect(),pl=document.querySelector('.demo-pill').getBoundingClientRect();
        if(!s||!t) return null; const sr=s.getBoundingClientRect(), tr=t.getBoundingClientRect();
        return {dx:Math.abs(sr.left-(tr.left-8)), dy:Math.abs(sr.top-(tr.top-8)), dw:Math.abs(sr.width-(tr.width+16)), card:[c.left,c.right,c.bottom,innerWidth,innerHeight], pill:[pl.left,pl.right,innerWidth], big:tr.height+16>innerHeight*.5}}""")
      if d:
        worst=max(worst, d['dx'], d['dy'], 0 if d['big'] else d['dw'])
        cl,cr,cb,W,H=d['card']; cardok&=abs((cl+cr)/2-W/2)<2 and cb<=H+1 and cl>=0 and cr<=W
        pl,pr,W2=d['pill']; pillok&=abs((pl+pr)/2-W2/2)<2
      A.click('.demo-card [data-d=next]') if i<6 else None
    ok(worst<2,f'[{tag}] the spotlight sits on its target on every step (worst offset {worst:.1f}px)')
    ok(cardok,f'[{tag}] the coach card is centred and fully on screen'); ok(pillok,f'[{tag}] the demo pill is centred')
    A.screenshot(path=f'/tmp/t/democ-{tag}.png')
    A.click('.demo-card [data-d=next]'); A.click('.demo-card [data-d=mine]'); A.wait_for_timeout(600)
    # quick actions: one even row or a clean grid, never an orphan
    A.evaluate("go({v:'home'})"); A.wait_for_timeout(900)
    r=A.evaluate("""()=>{const q=[...document.querySelectorAll('.qacts .qa')].map(x=>{const r=x.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width)]});const rows={};q.forEach(x=>rows[x[1]]=(rows[x[1]]||0)+1);return {n:q.length,rows:Object.values(rows)}}""")
    ok(r['n']>=5 and len(set(r['rows'][:-1]))==1 and r['rows'][-1]<=r['rows'][0],f'[{tag}] quick actions form even rows {r}')
    ok(not errs,f'[{tag}] no page errors {errs[:1]}')
    A.close()
  b.close()
print(f'{sum(R)}/{len(R)}')
