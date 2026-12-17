// Owestar payments setup: run by deploy.sh after the server is live (or on its own: node payments-setup.mjs https://your-server).
// It asks for your Stripe secret key once, then in your Stripe account it:
//   1. creates (or reuses) the two yearly prices: Owestar Pro $15 and Owestar Max $24.99
//   2. creates the webhook that tells the server when someone pays, renews, cancels or is refunded
//   3. sets up the "Manage or cancel" page, with switching between Pro and Max allowed
// and stores everything on the server as encrypted Cloudflare secrets. Nothing is written to a file.
import { createInterface } from 'node:readline/promises';
import { spawnSync } from 'node:child_process';

const API = process.env.STRIPE_API || 'https://api.stripe.com';
const DRY = !!process.env.OWESTAR_DRY;          // tests: print the secrets instead of storing them
const server = (process.argv[2] || '').replace(/\/+$/, '');
if (!/^https?:\/\//.test(server)) { console.error('Usage: node payments-setup.mjs https://owestar-chat.<you>.workers.dev'); process.exit(1); }

const rl = createInterface({ input: process.stdin, output: process.stdout });
let key = process.env.STRIPE_KEY || '';
let pub = process.env.STRIPE_PUBLISHABLE || '';
if (!key) {
  console.log('\nPaste your Stripe secret key. Find it at dashboard.stripe.com > Developers > API keys.');
  console.log('Use the TEST key (sk_test_…) first: test purchases with card 4242 4242 4242 4242. Swap to sk_live_… when you launch.');
  key = (await rl.question('Stripe secret key: ')).trim();
  pub = (await rl.question('Stripe publishable key (starts with pk_test_ or pk_live_, this one is public): ')).trim();
}
rl.close();
if (!/^(sk|rk)_(test|live)_/.test(key)) { console.error('That doesn’t look like a Stripe secret key (it starts with sk_test_ or sk_live_).'); process.exit(1); }
const live = key.includes('_live_');

const enc = (o, p = new URLSearchParams(), k = '') => { for (const [kk, v] of Object.entries(o)) { const n = k ? `${k}[${kk}]` : kk; if (v == null) continue; if (typeof v === 'object') enc(v, p, n); else p.append(n, String(v)); } return p; };
async function stripe(method, path, body) {
  const r = await fetch(API + path, { method, headers: { authorization: 'Bearer ' + key, ...(body ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) }, body: body ? enc(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || `Stripe said ${r.status}`);
  return j;
}

async function price(lookup, name, cents, blurb) {
  const found = await stripe('GET', '/v1/prices?active=true&lookup_keys[]=' + lookup);
  if (found.data && found.data[0]) { console.log(`  ✓ ${name} already exists (${found.data[0].id})`); return found.data[0]; }
  const prod = await stripe('POST', '/v1/products', { name, description: blurb });
  const p = await stripe('POST', '/v1/prices', { product: prod.id, unit_amount: cents, currency: 'usd', recurring: { interval: 'year' }, lookup_key: lookup, nickname: name + ' yearly' });
  console.log(`  ✓ created ${name}: $${(cents / 100).toFixed(2)} a year (${p.id})`); return p;
}

try {
  console.log(`\nSetting up payments in Stripe ${live ? 'LIVE mode — real cards will be charged' : 'test mode'}…`);
  const pro = await price('owestar_pro_year', 'Owestar Pro', 1500, 'Trip reports, automatic reminders and every theme.');
  const max = await price('owestar_max_year', 'Owestar Max', 2499, 'Everything in Pro, plus Year in review, Max-only themes and a year of Recently deleted.');

  const hookUrl = server + '/pro/webhook';
  const events = ['checkout.session.completed', 'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted', 'customer.subscription.resumed', 'invoice.paid', 'invoice.payment_succeeded', 'invoice.payment_failed', 'charge.refunded', 'charge.dispute.created'];
  const old = await stripe('GET', '/v1/webhook_endpoints?limit=100');
  for (const w of old.data || []) if (w.url === hookUrl) await stripe('DELETE', '/v1/webhook_endpoints/' + w.id);   // its signing secret can't be read again, so make a fresh one
  const hook = await stripe('POST', '/v1/webhook_endpoints', { url: hookUrl, enabled_events: events, description: 'Owestar Pro and Max' });
  console.log('  ✓ webhook ' + hookUrl);

  const portal = await stripe('POST', '/v1/billing_portal/configurations', {
    business_profile: { headline: 'Owestar Premium: manage your plan' },
    features: {
      invoice_history: { enabled: 'true' }, payment_method_update: { enabled: 'true' },
      subscription_cancel: { enabled: 'true', mode: 'at_period_end' },
      subscription_update: { enabled: 'true', default_allowed_updates: ['price'], proration_behavior: 'always_invoice', products: [{ product: pro.product, prices: [pro.id] }, { product: max.product, prices: [max.id] }] },
    },
  });
  console.log('  ✓ "Manage or cancel" page, with switching between Pro and Max');

  const secrets = { STRIPE_SECRET: key, STRIPE_WEBHOOK_SECRET: hook.secret, STRIPE_PRICE_PRO: pro.id, STRIPE_PRICE_MAX: max.id, STRIPE_PORTAL_CONFIG: portal.id, ...(/^pk_(test|live)_/.test(pub) ? { STRIPE_PUBLISHABLE: pub } : {}) };
  console.log('\nStoring them on your server as encrypted secrets…');
  for (const [name, value] of Object.entries(secrets)) {
    if (DRY) { console.log(`  DRY ${name}=${name === 'STRIPE_SECRET' || name === 'STRIPE_WEBHOOK_SECRET' ? value.slice(0, 8) + '…' : value}`); continue; }
    const r = spawnSync('npx', ['wrangler', 'secret', 'put', name], { input: value + '\n', stdio: ['pipe', 'ignore', 'inherit'], shell: process.platform === 'win32' });
    if (r.status !== 0) throw new Error('Couldn’t store ' + name + ' on Cloudflare.');
    console.log('  ✓ ' + name);
  }
  if (!DRY) { const c = await fetch(server + '/pro/status?id=' + '0'.repeat(32)).then(r => r.ok).catch(() => false); console.log(c ? '\nThe server answers. Payments are on.' : '\nSaved. The server may take a few seconds to pick the secrets up.'); }
  console.log(live ? 'You are in LIVE mode: real payments are on.' : 'Test mode: buy Pro or Max in the app with card 4242 4242 4242 4242, any future date, any CVC.');
} catch (e) {
  console.error('\nStripe setup stopped: ' + e.message);
  console.error('Nothing was charged. Fix the issue above and run  bash deploy.sh  again; it picks up where it left off.');
  process.exit(1);
}
