import os as _os
import subprocess as _sp, sys as _sys, os as _os
_sp.run([_sys.executable, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'tools', 'sync_permissions.py')], check=False, stdout=_sp.DEVNULL)
ROOT = _os.environ.get('OWESTAR_ROOT') or _os.path.abspath(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
OUT = _os.environ.get('OWESTAR_OUT') or _os.path.join(ROOT, 'out'); _os.makedirs(OUT, exist_ok=True)
"""Copy the app into the website as an installable, offline-capable web app at /app/."""
import os, shutil, json, time
SRC = ROOT + '/desk/app'; DST = ROOT + '/cf/owestar-site/app'
shutil.rmtree(DST, ignore_errors=True); shutil.copytree(SRC, DST)
shell = ['./']
for root, dirs, files in os.walk(DST):
    rel = os.path.relpath(root, DST)
    if rel.startswith('vendor/core') or rel.startswith('vendor/lang'): continue
    for f in files:
        p = os.path.normpath(os.path.join(rel, f))
        if f.endswith(('.map',)) : continue
        shell.append(p)
tpl = open(ROOT + '/desk/web/sw.template.js').read()
open(os.path.join(DST, 'sw.js'), 'w').write(tpl.replace('%BUILD%', str(int(time.time()))).replace('%SHELL%', json.dumps(sorted(set(shell)))))
print(len(shell), 'files in the offline shell')
