"""Builds the Max preview artifact: the app with every Max feature unlocked from the start.
Run after build_single.py:  python3 desk/web/build_max.py   -> out/owestar-max.html and desk/pub/max/index.html"""
import os, re
ROOT = os.environ.get('OWESTAR_ROOT') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.environ.get('OWESTAR_OUT') or os.path.join(ROOT, 'out'); os.makedirs(OUT, exist_ok=True)
s = open(os.path.join(OUT, 'owestar-app.html')).read()
inj = open(os.path.join(ROOT, 'desk/web/max_boot.js')).read()
pn = open(os.path.join(ROOT, 'desk/web/phone_notes.js')).read(); blk = pn[pn.index("/* In the Claude artifact viewer, saving a file"):]
k = s.rindex('</body>'); s = s[:k] + '<script>\n' + inj + '\n</script>\n<script>' + blk + '</script>\n' + s[k:]
s = s.replace('<head>', '<head><script>window.__PRO_PREVIEW=true;</script>', 1)
s = re.sub(r'<title>[^<]*</title>', '<title>Owestar Max</title>', s, count=1)
os.makedirs(os.path.join(ROOT, 'desk/pub/max'), exist_ok=True)
open(os.path.join(ROOT, 'desk/pub/max/index.html'), 'w').write(s); open(os.path.join(OUT, 'owestar-max.html'), 'w').write(s)
print('owestar-max.html', len(s) // 1024, 'KB')
