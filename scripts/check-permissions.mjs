// Run with: npm run permissions:apply
// Checks that the wording in config/permissions.config.json is good enough for App Store and Play review.
import { readFileSync } from 'node:fs';
const cfg = JSON.parse(readFileSync(new URL('../config/permissions.config.json', import.meta.url)));
const problems = [];
for (const [k, p] of Object.entries(cfg.permissions)) {
  if (k === 'internet') continue;
  for (const f of ['ios', 'android']) {
    const t = p[f] || '';
    if (t.length < 40) problems.push(`${k}.${f} is too short (${t.length} characters). Apple rejects vague text like "Camera is needed". Say what for.`);
    if (/\b(lorem|todo|tbd|xxx)\b/i.test(t)) problems.push(`${k}.${f} still has placeholder text.`);
  }
  if (!p.why || p.why.length < 30) problems.push(`${k}.why is too short.`);
}
if (/example\.com|hello@owestar\.app/.test(JSON.stringify(cfg.app))) console.log('Note: supportEmail is still the placeholder hello@owestar.app. Stores need a real, monitored address.');
if (problems.length) { console.error('\nFix these first:\n - ' + problems.join('\n - ')); process.exit(1); }
console.log('Permission wording looks good for both stores.');
