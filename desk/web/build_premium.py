"""Builds the Premium preview artifact (the app opened straight on the plans) from the single-file app.
Run after build_single.py:  python3 desk/web/build_premium.py   -> out/owestar-premium.html and desk/pub/premium/index.html"""
import os, re
import subprocess as _sp, sys as _sys, os as _os
_sp.run([_sys.executable, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'tools', 'sync_permissions.py')], check=False, stdout=_sp.DEVNULL)
ROOT = os.environ.get('OWESTAR_ROOT') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.environ.get('OWESTAR_OUT') or os.path.join(ROOT, 'out'); os.makedirs(OUT, exist_ok=True)
s = open(os.path.join(OUT, 'owestar-app.html')).read()
inj = open(os.path.join(ROOT, 'desk/web/premium_boot.js')).read()
pn = open(os.path.join(ROOT, 'desk/web/phone_notes.js')).read(); blk = pn[pn.index("/* In the Claude artifact viewer, saving a file"):]
k = s.rindex('</body>'); s = s[:k] + '<script>\n' + inj + '\n</script>\n<script>' + blk + '</script>\n' + s[k:]
s = re.sub(r'<title>[^<]*</title>', '<title>Owestar Premium</title>', s, count=1)
os.makedirs(os.path.join(ROOT, 'desk/pub/premium'), exist_ok=True)
open(os.path.join(ROOT, 'desk/pub/premium/index.html'), 'w').write(s); open(os.path.join(OUT, 'owestar-premium.html'), 'w').write(s)
print('owestar-premium.html', len(s) // 1024, 'KB')
