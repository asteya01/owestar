/* The Owestar server every copy of the app talks to: chat, sync, sign-in, status checks and Pro payments.
   Filled in when the server is deployed (see owestar-server/GO-LIVE.md). Empty means the app asks for an address. */
const OWESTAR_SERVER = 'https://owestar-chat.asteya.workers.dev';
/* The Owestar website. The web app uses whatever address it is served from, so share links keep working
   if the site moves; the desktop and phone builds fall back to this address. */
const OWESTAR_HOME = 'https://owestar.asteya.workers.dev';
const OWESTAR_SITE = (() => { try { const o = location.origin; if (/^https:/.test(o) && !/claude\.(ai|site|com)|claudeusercontent|anthropic/.test(o) && /\/app\/?/.test(location.pathname)) return o; } catch (e) {} return OWESTAR_HOME; })();

/* Supabase (optional cloud account, backup, suggestions and error reports). Both values are PUBLIC by design:
   the anon key is protected by Row Level Security. Never put the service-role key here.
   Fill them in with:  python3 desk/tools/set_supabase.py https://xxxx.supabase.co <anon-key>  (empty = Supabase stays off) */
const OWESTAR_SUPABASE = { url: '', anon: '' };
