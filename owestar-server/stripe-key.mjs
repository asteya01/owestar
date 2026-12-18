// One-time fix for "Stripe opens in a new page": puts your PUBLIC Stripe key on the server and ships the newest server code.
// Run from the project folder with:  npm run server:stripe
// It asks for your publishable key (pk_test_… or pk_live_…). That key is public by design, but it still goes in as an
// encrypted Cloudflare secret, never into a file. Your secret key (sk_…) is not needed again.
import { createInterface } from 'node:readline/promises';
import { spawnSync } from 'node:child_process';

const server = (process.argv[2] || process.env.OWESTAR_SERVER || 'https://owestar-chat.asteya.workers.dev').replace(/\/+$/, '');
const sh = (args, input) => spawnSync('npx', ['wrangler', ...args], { stdio: [input ? 'pipe' : 'inherit', 'inherit', 'inherit'], input, shell: process.platform === 'win32' });

console.log('\nStripe card form, inside the app');
console.log('1. Open https://dashboard.stripe.com/test/apikeys (use /apikeys when you go live).');
console.log('2. Copy the "Publishable key" (it starts with pk_test_). Do not copy the secret key.\n');
const rl = createInterface({ input: process.stdin, output: process.stdout });
const pub = (process.env.STRIPE_PUBLISHABLE || await rl.question('Publishable key: ')).trim(); rl.close();
if (!/^pk_(test|live)_[A-Za-z0-9]+$/.test(pub)) { console.error('\nThat isn’t a publishable key. It starts with pk_test_ or pk_live_.'); process.exit(1); }

if (spawnSync('npx', ['wrangler', 'whoami'], { stdio: 'ignore', shell: process.platform === 'win32' }).status !== 0) { console.log('\nSigning in to Cloudflare (a browser window opens)…'); sh(['login']); }
console.log('\nStoring the key…');
if (sh(['secret', 'put', 'STRIPE_PUBLISHABLE'], pub + '\n').status !== 0) { console.error('Could not store the key. Run  npm run server:deploy  once, then try again.'); process.exit(1); }
console.log('\nShipping the newest server…');
if (sh(['deploy']).status !== 0) { console.error('Deploy failed. See the message above.'); process.exit(1); }

try {
  const c = await (await fetch(server + '/pro/config')).json();
  console.log(c && c.ready && c.publishableKey ? '\n✔ Done. The card form now opens inside Owestar. Refresh the app and tap Start free trial.' : '\nDeployed, but the server says payments are not fully set up yet. Run  npm run server:deploy  and answer Y to payments.');
} catch (e) { console.log('\nDeployed. Could not double-check from here, so open the app and try Start free trial.'); }
