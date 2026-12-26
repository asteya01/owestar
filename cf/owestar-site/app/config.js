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

/* Support address shown in the app (Report a problem, Talk to a person). Change everywhere at once with:
   python3 desk/tools/set_email.py you@yourdomain.com */
const OWESTAR_EMAIL = 'hello@owestar.app';
/* Where the app lives in the stores, for the Rate Owestar row. Filled by the store listing; empty hides the row. */
const OWESTAR_STORE_URL = '';

/* PostHog product analytics. OPT-IN: each person is asked once and can switch it off in Settings. Both values are PUBLIC by design
   (the project key starts phc_). Empty key = analytics stays off and nobody is asked. Fill with:
   python3 desk/tools/set_posthog.py phc_xxxxxxxx [https://us.i.posthog.com or https://eu.i.posthog.com] */
const OWESTAR_POSTHOG = { key: '', host: 'https://us.i.posthog.com' };
