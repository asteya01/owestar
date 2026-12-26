#!/usr/bin/env python3
"""Turns on anonymous, opt-in usage stats.  Usage: python3 desk/tools/set_posthog.py phc_yourProjectKey [https://us.i.posthog.com]
The project key (starts with phc_) is PUBLIC by design. If you paste a personal API key (phx_) by mistake, this refuses."""
import os, re, sys
root = os.environ.get('OWESTAR_ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
if len(sys.argv) not in (2, 3): sys.exit(__doc__)
key = sys.argv[1].strip(); host = (sys.argv[2] if len(sys.argv) == 3 else 'https://us.i.posthog.com').rstrip('/')
if key.startswith('phx_') or key.startswith('phs_'): sys.exit('That is a PRIVATE key. Use the Project API key that starts with phc_ (PostHog > Project settings).')
if not re.match(r'^phc_[A-Za-z0-9]{16,}$', key): sys.exit('That does not look like a PostHog project key (phc_...).')
if not re.match(r'^https://[a-z0-9.-]+$', host): sys.exit('The host should look like https://us.i.posthog.com or https://eu.i.posthog.com')
p = os.path.join(root, 'desk', 'app', 'config.js'); t = open(p).read()
t2 = re.sub(r"const OWESTAR_POSTHOG = \{[^}]*\};", "const OWESTAR_POSTHOG = { key: '%s', host: '%s' };" % (key, host), t)
open(p, 'w').write(t2); print('PostHog set in desk/app/config.js. Now rebuild: bash desk/tools/rebuild_all.sh')
