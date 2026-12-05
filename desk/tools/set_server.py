import os as _os
ROOT = _os.environ.get('OWESTAR_ROOT') or _os.path.abspath(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
OUT = _os.environ.get('OWESTAR_OUT') or _os.path.join(ROOT, 'out'); _os.makedirs(OUT, exist_ok=True)
"""Point every Owestar app at the deployed server: python3 set_server.py https://owestar-chat.you.workers.dev"""
import re, sys
url = sys.argv[1].strip().rstrip('/')
assert re.match(r'^https://[a-z0-9.-]+(:\d+)?$', url), 'Use the full https:// address'
p = ROOT + '/desk/app/config.js'; t = open(p).read()
t = re.sub(r"const OWESTAR_SERVER = '[^']*';", f"const OWESTAR_SERVER = '{url}';", t); open(p, 'w').write(t)
p = ROOT + '/cf/owestar-site/status.html'; t = open(p).read()
t = re.sub(r"const SERVER = '[^']*';", f"const SERVER = '{url}';", t); open(p, 'w').write(t)
print('Server set to', url, '— now rebuild: web app, single files, phone builds, website, installers.')
