#!/usr/bin/env python3
"""Turns config/permissions.config.json (the file you edit) into desk/app/perms.data.js (what the desktop and web app read).
Run after you change any permission text:  python3 desk/tools/sync_permissions.py"""
import json, os
ROOT = os.environ.get('OWESTAR_ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = os.path.join(ROOT, 'config', 'permissions.config.json'); dst = os.path.join(ROOT, 'desk', 'app', 'perms.data.js')
c = json.load(open(src))
for k, v in c['permissions'].items():
    assert v.get('why') and v.get('title'), f'{k}: needs a title and a why'
    if k not in ('internet',): assert len(v.get('ios', '')) > 40 and len(v.get('android', '')) > 40, f'{k}: the store sentences must be descriptive (at least a full sentence)'
open(dst, 'w').write('// GENERATED from config/permissions.config.json by desk/tools/sync_permissions.py. Edit the JSON, not this file.\nconst PERMS = ' + json.dumps({'app': c['app'], 'permissions': {k: {x: v[x] for x in ('title', 'icon', 'required', 'why', 'ifDenied')} for k, v in c['permissions'].items()}}, indent=1, ensure_ascii=False) + ';\n')
print('wrote', dst)
