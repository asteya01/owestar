// Continue with Google / Continue with Apple: run by deploy.sh (or: node auth-setup.mjs https://your-server).
// Asks for the IDs from Google and Apple and stores them on the server as encrypted Cloudflare secrets.
// Either one can be skipped; the app only shows sign-in buttons that work.
import { createInterface } from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const server = (process.argv[2] || '').replace(/\/+$/, '');
if (!/^https?:\/\//.test(server)) { console.error('Usage: node auth-setup.mjs https://owestar-chat.<you>.workers.dev'); process.exit(1); }
const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = async q => (await rl.question(q)).trim();
const yes = async q => /^y/i.test(await ask(q));
const put = (name, value) => {
  const r = spawnSync('npx', ['wrangler', 'secret', 'put', name], { input: value + '\n', stdio: ['pipe', 'ignore', 'inherit'], shell: process.platform === 'win32' });
  if (r.status !== 0) throw new Error('Couldn’t store ' + name + ' on Cloudflare.');
  console.log('  ✓ ' + name);
};
const have = (() => { const r = spawnSync('npx', ['wrangler', 'secret', 'list'], { encoding: 'utf8', shell: process.platform === 'win32' }); return r.stdout || ''; })();

try {
  // The key that locks every linked account. Made once and never changed: changing it would sign everyone out.
  if (!/AUTH_SECRET/.test(have)) { console.log('\nMaking the sign-in lock key (once)…'); put('AUTH_SECRET', randomBytes(32).toString('base64url')); }

  if (await yes('\nSet up Continue with Google? [y/N] ')) {
    console.log(`
  1. Open https://console.cloud.google.com/apis/credentials (make a project called Owestar if asked).
  2. OAuth consent screen: app name Owestar, your email, then Publish app.
  3. Create credentials > OAuth client ID > Web application.
     Authorised redirect URI:  ${server}/auth/google/callback
  4. Copy the Client ID and Client secret it shows.`);
    const id = await ask('Google Client ID: '), secret = await ask('Google Client secret: ');
    if (!/\.apps\.googleusercontent\.com$/.test(id) || !secret) throw new Error('That Client ID doesn’t look right (it ends in .apps.googleusercontent.com).');
    put('GOOGLE_CLIENT_ID', id); put('GOOGLE_CLIENT_SECRET', secret);
  }

  if (await yes('\nSet up Continue with Apple? This needs a paid Apple Developer account. [y/N] ')) {
    console.log(`
  1. https://developer.apple.com/account/resources/identifiers : add an App ID with "Sign in with Apple" ticked.
  2. Add a Services ID (for example com.owestar.signin), tick Sign in with Apple, Configure:
     Domain:      ${new URL(server).host}
     Return URL:  ${server}/auth/apple/callback
  3. Keys > add a key with Sign in with Apple, download the .p8 file, note its Key ID.
  4. Your Team ID is at the top right of the developer site.`);
    const cid = await ask('Services ID: '), team = await ask('Team ID: '), kid = await ask('Key ID: ');
    const path = (await ask('Path to the .p8 file (drag it here): ')).replace(/^['"]|['"]$/g, '').replace(/\\ /g, ' ');
    if (!existsSync(path)) throw new Error('Couldn’t find that .p8 file.');
    const p8 = readFileSync(path, 'utf8'); if (!/BEGIN PRIVATE KEY/.test(p8)) throw new Error('That file isn’t an Apple .p8 key.');
    put('APPLE_CLIENT_ID', cid); put('APPLE_TEAM_ID', team); put('APPLE_KEY_ID', kid); put('APPLE_PRIVATE_KEY', p8.trim().replace(/\n/g, '\\n'));
  }
  rl.close();
  const on = await fetch(server + '/auth/providers').then(r => r.json()).catch(() => ({}));
  console.log(`\nSign-in buttons: Google ${on.google ? 'on' : 'off'}, Apple ${on.apple ? 'on' : 'off'}. Run  bash deploy.sh  again any time to change them.`);
} catch (e) { rl.close(); console.error('\nSign-in setup stopped: ' + e.message + '\nRun  bash deploy.sh  again to finish it.'); process.exit(1); }
