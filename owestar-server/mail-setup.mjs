// One command to turn on email reminders:  npm run server:mail
// It asks for your Brevo API key (stored as an encrypted Cloudflare secret, never in a file), then deploys.
import { spawnSync } from 'node:child_process';
import readline from 'node:readline/promises';
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
console.log('\nEmail reminders use Brevo (free: 300 emails a day). In Brevo: Settings > SMTP & API > API keys > Generate. Also verify a sender email under Senders.\n');
const key = (await rl.question('Paste your Brevo API key (starts with xkeysib-): ')).trim();
rl.close();
if (!/^xkeysib-/.test(key)) { console.error('That doesn\'t look like a Brevo API key.'); process.exit(1); }
const r = spawnSync('npx', ['wrangler', 'secret', 'put', 'BREVO_API_KEY'], { input: key + '\n', stdio: ['pipe', 'ignore', 'inherit'], shell: process.platform === 'win32' });
if (r.status) process.exit(r.status);
console.log('\nSaved. Now open owestar-server/wrangler.toml and fill the [vars] lines MAIL_FROM, SUPABASE_URL and SUPABASE_ANON (the public one), then run: npm run deploy\n');
