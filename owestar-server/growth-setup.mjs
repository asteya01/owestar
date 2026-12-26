// Run:  npm run server:growth      (or  node growth-setup.mjs  inside owestar-server)
// Stores the keys for the money-making extras on Cloudflare as ENCRYPTED SECRETS. Nothing is written to a file.
// Every question is optional: press Enter to skip one, run it again later to add it.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import readline from 'node:readline/promises';
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const win = process.platform === 'win32';
const put = (name, value) => {
  const r = spawnSync('npx', ['wrangler', 'secret', 'put', name], { input: value + '\n', stdio: ['pipe', 'ignore', 'inherit'], shell: win });
  if (r.status !== 0) { console.error(`\nCould not store ${name}. Run  npx wrangler login  first, then try again.`); process.exit(1); }
  console.log(`  stored ${name}`);
};
const ask = async (q) => (await rl.question(q + '\n  > ')).trim();
console.log(`
Owestar growth setup. Each key is optional. Press Enter to skip.
Keys are typed here, sent to Cloudflare as encrypted secrets, and never saved in a file.
`);
let hook = '';
const dg = await ask('1. DEEPGRAM key for "Say it" voice entry (console.deepgram.com > API Keys, give it Member access):');
if (dg) put('DEEPGRAM_API_KEY', dg);
console.log('');
const rc = await ask('2. REVENUECAT secret key (RevenueCat > Project settings > API keys > Secret key, starts with sk_). Lets the server check store purchases:');
if (rc) {
  if (!/^sk_/.test(rc)) { console.error('  That does not look like a secret key (it should start with sk_). Skipped.'); }
  else {
    put('RC_SECRET', rc);
    hook = randomBytes(24).toString('hex'); put('RC_WEBHOOK_AUTH', hook);
  }
}
console.log('');
const mu = await ask('3. MODAL receipt-reader address (printed by  modal deploy , ends in .modal.run):');
if (mu) {
  if (!/^https:\/\/.+\.modal\.run/.test(mu)) console.error('  That does not look like a Modal address. Skipped.');
  else {
    const mk = await ask('   Modal proxy token ID (Modal > Settings > Proxy Auth Tokens, starts with wk-):');
    const ms = await ask('   Modal proxy token secret (starts with ws-):');
    if (mk && ms) { put('MODAL_RECEIPT_URL', mu); put('MODAL_KEY', mk); put('MODAL_SECRET', ms); }
    else console.error('  Need both token parts. Skipped.');
  }
}
rl.close();
const go = spawnSync('npx', ['wrangler', 'deploy'], { stdio: 'inherit', shell: win });
if (go.status !== 0) { console.error('\nKeys are stored, but the deploy failed. Run  bash deploy.sh  to finish.'); process.exit(1); }
console.log(`
Done. The server now has the new keys.
${hook ? `
ONE MORE STEP in RevenueCat (Project settings > Integrations > Webhooks > New):
  URL:                 <your server address>/pro/rc/webhook
  Authorization header: ${hook}
Write the header value down now. It is not shown again. (Without it RevenueCat cannot tell the server about purchases.)
` : ''}`);
