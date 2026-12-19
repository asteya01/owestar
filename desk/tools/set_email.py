#!/usr/bin/env python3
"""Puts your real support email everywhere the placeholder hello@owestar.app is used.
Usage:  python3 desk/tools/set_email.py you@yourdomain.com
Then rebuild (see CLAUDE.md "Build everything") or just run: bash desk/tools/rebuild_all.sh"""
import os, re, sys
root = os.environ.get('OWESTAR_ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
if len(sys.argv) != 2 or not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', sys.argv[1]): sys.exit(__doc__)
new, old, n = sys.argv[1], 'hello@owestar.app', 0
skip = {'node_modules', '.git', 'out', 'dist', 'artifacts', '.expo', '.wrangler'}
for d, ds, fs in os.walk(root):
    ds[:] = [x for x in ds if x not in skip and not (d.endswith('owestar-site') and x == 'app')]
    for f in fs:
        if not f.endswith(('.js', '.json', '.html', '.py', '.md', '.ts', '.toml', '.mjs', '.xcprivacy')) or f == 'appHtml.ts': continue
        p = os.path.join(d, f)
        try: t = open(p, encoding='utf-8').read()
        except Exception: continue
        if old in t and os.path.basename(p) != 'set_email.py': open(p, 'w', encoding='utf-8').write(t.replace(old, new)); n += 1
print(f'Updated {n} files to {new}. Now run: bash desk/tools/rebuild_all.sh')
