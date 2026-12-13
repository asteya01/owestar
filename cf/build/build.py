import os as _os
ROOT = _os.environ.get('OWESTAR_ROOT') or _os.path.abspath(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
OUT = _os.environ.get('OWESTAR_OUT') or _os.path.join(ROOT, 'out'); _os.makedirs(OUT, exist_ok=True)
import json,html
c=json.load(open(ROOT + '/cf/build/content.json'))
t=open(ROOT + '/cf/build/template.html').read()
d=open(ROOT + '/wordmark/d.txt').read(); v=open(ROOT + '/wordmark/vb.txt').read()
CAPS=[('01','Everything at a glance','Who owes you, who you owe, and what’s due next. One calm screen, no digging.'),
('02','Snap the bill. Done.','Owestar reads every item, the tax and the tip, then splits it the way you say it: “Sam had the burger.”'),
('03','Every number, explained','Tap “Why this number?” to see what someone paid, their share, and the effect of every single expense.'),
('04','Talk money, right there','Group chats with the tally on top, polls, voice notes and a Pay button. End-to-end encrypted.')]
tourcaps=''.join(f'<div class="tcap"><div class="tk">{k}</div><h3>{h}</h3><p>{p}</p></div>' for k,h,p in CAPS)
caps=''.join(f'<div class="cap"><div class="k">{k}</div><h3>{h}</h3><p>{p}</p></div>' for k,h,p in CAPS)
fixed=''.join(f'<article class="fix" style="--d:{.15+i*.06:.2f}s"><div style="display:flex;align-items:center"><span class="ic">{ic}</span><span class="lab">{html.escape(lab)}</span></div><p class="was"><s>{html.escape(was)}</s></p><p class="now">{html.escape(now)}</p><span class="glare"></span></article>' for i,(lab,was,now,ic) in enumerate(c['fixed']))
rows=''.join(f'<tr><td>{html.escape(a)}</td><td>{html.escape(b)}</td><td>{html.escape(cc)}</td></tr>' for a,b,cc in c['rows'])
faq=''.join(f'<details><summary>{html.escape(q)}<i aria-hidden="true"></i></summary><p>{a}</p></details>' for q,a in c['faq'])
t=t.replace('%PIPFAQ%',json.dumps(c['faq'],ensure_ascii=False).replace('</','<\\/'))
t=t.replace('%VB%',v).replace('%D%',d).replace('%CAPS%',caps).replace('%TOURCAPS%',tourcaps).replace('%FIXED%',fixed).replace('%ROWS%',rows).replace('%FAQ%',faq)
assert '%' not in ''.join(x for x in ['%VB%','%D%','%CAPS%','%TOURCAPS%','%FIXED%','%ROWS%','%FAQ%'] if x in t)
open(ROOT + '/cf/owestar-site/index.html','w').write(t); print(len(t))
