#!/usr/bin/env python3
"""Points the app at your Supabase project.  Usage: python3 desk/tools/set_supabase.py https://abcd.supabase.co <anon-key>
Only the PUBLIC anon key goes in. If you paste a service_role key by mistake, this refuses."""
import base64, json, os, re, sys
root = os.environ.get('OWESTAR_ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
if len(sys.argv) != 3: sys.exit(__doc__)
url, key = sys.argv[1].rstrip('/'), sys.argv[2].strip()
if not re.match(r'^https://[a-z0-9-]+\.supabase\.co$', url): sys.exit('That URL should look like https://abcdefgh.supabase.co')
try:
    body = key.split('.')[1]; role = json.loads(base64.urlsafe_b64decode(body + '=' * (-len(body) % 4))).get('role')
except Exception:
    role = 'anon' if key.startswith('sb_publishable_') else None
if role == 'service_role' or key.startswith('sb_secret_'): sys.exit('That is the SECRET key. Use the "anon" / "publishable" key instead. Never put the secret one in the app.')
if role != 'anon': sys.exit('That does not look like an anon (public) key.')
p = os.path.join(root, 'desk', 'app', 'config.js'); t = open(p).read()
t2 = re.sub(r"const OWESTAR_SUPABASE = \{[^}]*\};", "const OWESTAR_SUPABASE = { url: '%s', anon: '%s' };" % (url, key), t)
open(p, 'w').write(t2); print('Supabase set in desk/app/config.js. Now rebuild: see CLAUDE.md "Build everything".')
