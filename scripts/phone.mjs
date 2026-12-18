// npm run phone            opens Owestar in a phone window (iPhone 15 Pro look), next to your editor. No accounts, no phone needed.
// npm run phone:android    same, with a Pixel 8 frame.
// It starts the app, waits until it is ready, then opens a clean window with the phone in it. Ctrl+C stops everything it started.
// The phone window runs the same app code as the real phones, in a browser engine. For the true native shell use npm run phone:device.
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..');
const kind = process.argv[2] === 'android' ? 'android' : 'ios';
const PORT = +(process.env.EXPO_PORT || 8081), APP = `http://localhost:${PORT}`;
const children = [];
const say = m => console.log(m);
const up = async url => { try { const r = await fetch(url, { signal: AbortSignal.timeout(2500) }); return r.ok; } catch { return false; } };
const stop = () => { for (const c of children) { try { process.kill(-c.pid, 'SIGTERM'); } catch { try { c.kill(); } catch {} } } };
process.on('SIGINT', () => { stop(); process.exit(0); }); process.on('SIGTERM', () => { stop(); process.exit(0); }); process.on('exit', stop);

// 1. the app (reuse one that is already running)
if (await up(APP)) say(`Using the app already running on ${APP}`);
else {
  say('Starting the app… the first start takes a minute or two.');
  const ex = spawn('npx', ['expo', 'start', '--web', '--port', String(PORT)], { cwd: join(root, 'apps/ios'), detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, BROWSER: 'none', EXPO_NO_TELEMETRY: '1', EXPO_OFFLINE: '1', CI: '' } });
  children.push(ex); let log = '';
  const keep = d => { log = (log + d).slice(-4000); if (/error|failed|Unable/i.test(String(d))) process.stderr.write(String(d)); };
  ex.stdout.on('data', keep); ex.stderr.on('data', keep);
  ex.on('exit', c => { if (c) { console.error('\nThe app stopped (code ' + c + '). Last output:\n' + log); process.exit(1); } });
  const t0 = Date.now();
  while (!(await up(APP))) { if (Date.now() - t0 > 240000) { console.error('The app did not start in 4 minutes. Last output:\n' + log); process.exit(1); } await new Promise(r => setTimeout(r, 1500)); }
}

// 2. the phone frame, served on its own small port
const html = readFileSync(join(here, 'phone/frame.html'), 'utf8').replace('__APP__', APP);
const srv = createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(html); });
await new Promise(r => srv.listen(+(process.env.PHONE_PORT || 8099), '127.0.0.1', r).on('error', () => srv.listen(0, '127.0.0.1', r)));
const url = `http://localhost:${srv.address().port}/?d=${kind}`;

// 3. a clean app-style window (no tabs or address bar), its own profile so it never touches yours
const cands = [process.env.CHROME, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'].filter(Boolean);
const chrome = cands.find(c => spawnSync('sh', ['-c', `command -v ${c}`], { stdio: 'ignore' }).status === 0);
if (!chrome) { say(`\nOpen this in any browser:  ${url}`); }
else {
  const prof = join(tmpdir(), 'owestar-phone-window'); mkdirSync(prof, { recursive: true });
  const w = kind === 'android' ? 520 : 500, h = 1000;
  const c = spawn(chrome, [`--app=${url}`, `--user-data-dir=${prof}`, `--window-size=${w},${h}`, '--no-first-run', '--no-default-browser-check', '--disable-features=Translate,TranslateUI'], { detached: true, stdio: 'ignore' });
  c.unref(); c.on('error', () => say(`\nOpen this in any browser:  ${url}`));
}
say(`\nThe phone window is open.  (${url})`);
say('Put your editor on the left and the phone on the right: Super + Left in Cursor, Super + Right on the phone.');
say('Save a file in desk/app or packages/mobile and the phone updates. After editing desk/app run: npm run native:build');
say('Press Ctrl+C here to stop.');
await new Promise(() => {});
