// Run:  node notify-setup.mjs
// Makes a private notification channel name, stores it on your server as a secret, and tells you how to subscribe.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
const topic = 'owestar-' + randomBytes(12).toString('hex');
const r = spawnSync('npx', ['wrangler', 'secret', 'put', 'NOTIFY_TOPIC'], { input: topic + '\n', stdio: ['pipe', 'ignore', 'inherit'], shell: process.platform === 'win32' });
if (r.status !== 0) { console.error('Could not store the secret. Run  npx wrangler login  first, then try again.'); process.exit(1); }
console.log(`
Done. Your private channel is:

    ${topic}

Now subscribe on each device you want buzzed:
  Phone:  install the free "ntfy" app (App Store or Google Play), tap +, paste the name above, subscribe.
  Laptop: open https://ntfy.sh/${topic} in a browser and click "Subscribe to notifications"
          (or install the ntfy desktop app). Keep that tab or app open.

Keep the name private: anyone who has it can read these messages. Write it down; it is not shown again.
`);
