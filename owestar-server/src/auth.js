// Continue with Google / Continue with Apple.
//
// Owestar accounts are a random account key (see the app's sync.js). Signing in with Google or Apple simply finds that
// key again: the first time you sign in, your device hands the server its account key, which is stored encrypted with
// AUTH_SECRET and filed under a hash of your Google or Apple user ID. Next time, on any device, the same sign-in hands
// it back. Nothing else about you is kept: no name, no email, no tokens.
//
// The flow works the same on every platform, with no app links or custom URL schemes:
//   1. the app makes a random 128-bit `state` and opens  /auth/<provider>/start?state=…  in the browser,
//   2. the provider sends the browser back to /auth/<provider>/callback, where the server checks who it is,
//   3. meanwhile the app polls  /auth/result?state=…  and gets back { done, isNew, key? } exactly once.
//
// Secrets (set by deploy.sh): AUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET,
//   APPLE_CLIENT_ID (the Services ID), APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (the .p8 file's contents).

const HDR = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'cache-control': 'no-store' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...HDR } });
const isState = s => /^[a-f0-9]{32}$/.test(String(s || ''));
const isKey = s => /^[0-9A-Z]{32}$/.test(String(s || ''));
const TTL = 10 * 60e3;
const enc = new TextEncoder();
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const jwtPayload = t => JSON.parse(new TextDecoder().decode(unb64u(String(t).split('.')[1] || '')));
const hexOf = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

export const providers = env => ({
  google: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.AUTH_SECRET),
  apple: !!(env.APPLE_CLIENT_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY && env.AUTH_SECRET),
});

async function wrapKey(secret) { return crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode('owestar-auth:' + secret)), 'AES-GCM', false, ['encrypt', 'decrypt']); }
export async function seal(secret, text) { const iv = crypto.getRandomValues(new Uint8Array(12)); const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await wrapKey(secret), enc.encode(text)); return b64u(iv) + '.' + b64u(c); }
export async function unseal(secret, s) { const [iv, c] = String(s).split('.'); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(iv) }, await wrapKey(secret), unb64u(c))); }

// Apple wants a short-lived ES256 JWT, signed with your .p8 key, as the client secret.
async function appleSecret(env) {
  const pem = String(env.APPLE_PRIVATE_KEY).replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const key = await crypto.subtle.importKey('pkcs8', unb64u(pem.replace(/\+/g, '-').replace(/\//g, '_')), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(enc.encode(JSON.stringify({ alg: 'ES256', kid: env.APPLE_KEY_ID })));
  const body = b64u(enc.encode(JSON.stringify({ iss: env.APPLE_TEAM_ID, iat: now, exp: now + 600, aud: 'https://appleid.apple.com', sub: env.APPLE_CLIENT_ID })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head + '.' + body));
  return `${head}.${body}.${b64u(sig)}`;
}

const page = (title, text, ok) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{margin:0;min-height:100svh;display:grid;place-items:center;font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;background:#F6F5F2;color:#141317}
main{max-width:380px;padding:32px;text-align:center}.s{font-size:44px;color:#5E43C8;line-height:1}.b{display:inline-grid;place-items:center;width:64px;height:64px;border-radius:20px;background:${ok ? '#E6F4EC' : '#FBEAE3'};color:${ok ? '#16794A' : '#B4471B'};font-size:30px;margin:18px 0 6px}
h1{font-size:22px;letter-spacing:-.02em;margin:10px 0 6px}p{color:#5C5966;margin:0}</style></head><body><main><img class="s" alt="owestar" width="56" height="56" style="border-radius:16px" src="data:image/png;base64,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"><div class="b">${ok ? '✓' : '!'}</div><h1>${title}</h1><p>${text}</p></main>
${ok ? '<script>setTimeout(()=>{try{window.close()}catch(e){}},1800)</script>' : ''}</body></html>`, { status: ok ? 200 : 400, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });

export async function handleAuth(req, env, url) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: HDR });
  const path = url.pathname.replace(/^\/auth\/?/, ''), on = providers(env), self = url.origin;
  if (path === 'providers') return json(on);
  if (!env.IDS) return json({ error: 'auth_not_enabled' }, 503);
  const ids = env.IDS.get(env.IDS.idFromName('ids'));
  const call = (op, data) => ids.fetch('https://ids/' + op, { method: 'POST', body: JSON.stringify(data || {}) }).then(r => r.json());

  let m = path.match(/^(google|apple)\/start$/);
  if (m) {
    const p = m[1], state = url.searchParams.get('state');
    if (!on[p]) return page('Not switched on yet', `Sign in with ${p === 'google' ? 'Google' : 'Apple'} isn’t set up on this Owestar server yet. Use a code from another device instead.`, false);
    if (!isState(state)) return page('That link didn’t work', 'Go back to Owestar and try again.', false);
    const nonce = b64u(crypto.getRandomValues(new Uint8Array(16)));
    await call('start', { state, provider: p, nonce });
    const q = p === 'google'
      ? new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: self + '/auth/google/callback', response_type: 'code', scope: 'openid email', state, nonce, prompt: 'select_account' })
      : new URLSearchParams({ client_id: env.APPLE_CLIENT_ID, redirect_uri: self + '/auth/apple/callback', response_type: 'code', response_mode: 'form_post', scope: 'email', state, nonce });
    return Response.redirect((p === 'google' ? 'https://accounts.google.com/o/oauth2/v2/auth?' : 'https://appleid.apple.com/auth/authorize?') + q, 302);
  }

  m = path.match(/^(google|apple)\/callback$/);
  if (m) {
    const p = m[1], P = p === 'google' ? 'Google' : 'Apple';
    const f = req.method === 'POST' ? Object.fromEntries(await req.formData()) : Object.fromEntries(url.searchParams);
    const state = f.state;
    if (f.error) { if (isState(state)) await call('fail', { state, error: f.error === 'access_denied' || f.error === 'user_cancelled_authorize' ? 'cancelled' : 'provider' }); return page('Sign-in cancelled', 'Nothing changed. You can close this tab and go back to Owestar.', false); }
    if (!isState(state) || !f.code) return page('That didn’t work', 'Go back to Owestar and try again.', false);
    const pend = await call('get', { state });
    if (!pend || pend.provider !== p || pend.expired) return page('That sign-in expired', 'Go back to Owestar and start again. Sign-in links last 10 minutes.', false);
    try {
      const tokenUrl = p === 'google' ? 'https://oauth2.googleapis.com/token' : 'https://appleid.apple.com/auth/token';
      const body = new URLSearchParams({ grant_type: 'authorization_code', code: f.code, redirect_uri: self + `/auth/${p}/callback`, client_id: p === 'google' ? env.GOOGLE_CLIENT_ID : env.APPLE_CLIENT_ID, client_secret: p === 'google' ? env.GOOGLE_CLIENT_SECRET : await appleSecret(env) });
      const r = await fetch(env.AUTH_TOKEN_URL || tokenUrl, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body });
      const t = await r.json().catch(() => ({}));
      if (!r.ok || !t.id_token) throw new Error('token');
      // The ID token came straight from the provider over TLS in exchange for a one-time code, so it is trusted as-is;
      // we still check who it was issued to, by whom, and that it answers this sign-in.
      const c = jwtPayload(t.id_token), aud = p === 'google' ? env.GOOGLE_CLIENT_ID : env.APPLE_CLIENT_ID;
      const issOk = p === 'google' ? /^(https:\/\/)?accounts\.google\.com$/.test(c.iss) : c.iss === 'https://appleid.apple.com';
      if (!issOk || (Array.isArray(c.aud) ? !c.aud.includes(aud) : c.aud !== aud) || !c.sub || (c.nonce && c.nonce !== pend.nonce) || (c.exp && c.exp * 1000 < Date.now())) throw new Error('claims');
      const who = await hexOf(p + ':' + c.sub);
      const res = await call('finish', { state, who, email: c.email ? String(c.email).replace(/^(.).*(@.*)$/, '$1•••$2') : '' });
      return page(res.isNew ? `Welcome to Owestar` : `Welcome back`, `You’re signed in with ${P}. Go back to Owestar: it’s already picking up where you are.`, true);
    } catch (e) {
      await call('fail', { state, error: 'provider' });
      return page('That didn’t work', `${P} couldn’t confirm the sign-in. Go back to Owestar and try again.`, false);
    }
  }

  if (path === 'result' && req.method === 'GET') {
    const state = url.searchParams.get('state'); if (!isState(state)) return json({ error: 'bad_state' }, 400);
    const r = await call('result', { state });
    if (r.key) r.key = await unseal(env.AUTH_SECRET, r.key);
    return json(r);
  }
  if (path === 'claim' && req.method === 'POST') {
    const { state, key, vid } = await req.json().catch(() => ({}));
    if (!isState(state) || !isKey(key)) return json({ error: 'bad_request' }, 400);
    const r = await call('claim', { state, sealed: await seal(env.AUTH_SECRET, key), vid: /^[a-f0-9]{32}$/.test(vid || '') ? vid : '' });
    return json(r, r.ok ? 200 : 409);
  }
  if (path === 'forget' && req.method === 'POST') {
    const { vid } = await req.json().catch(() => ({}));
    return json(await call('forget', { vid }));
  }
  return json({ error: 'not_found' }, 404);
}

export class Ids {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS ident (who TEXT PRIMARY KEY, sealed TEXT, created INTEGER, seen INTEGER)');
    try { this.sql.exec('ALTER TABLE ident ADD COLUMN vid TEXT'); } catch (e) { /* column already there */ }
    this.sql.exec('CREATE TABLE IF NOT EXISTS pend (state TEXT PRIMARY KEY, provider TEXT, nonce TEXT, created INTEGER, who TEXT, status TEXT, email TEXT, is_new INTEGER, taken INTEGER DEFAULT 0)');
  }
  one(q, ...a) { const r = [...this.sql.exec(q, ...a)]; return r[0] || null; }
  async fetch(req) {
    const op = new URL(req.url).pathname.slice(1), d = await req.json().catch(() => ({})), now = Date.now();
    const out = o => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
    this.sql.exec('DELETE FROM pend WHERE created < ?', now - 3 * TTL);
    const p = d.state && this.one('SELECT * FROM pend WHERE state = ?', d.state);
    if (op === 'start') { this.sql.exec('INSERT OR REPLACE INTO pend (state, provider, nonce, created, status) VALUES (?,?,?,?,?)', d.state, d.provider, d.nonce, now, 'pending'); return out({ ok: true }); }
    if (op === 'get') return out(p ? { provider: p.provider, nonce: p.nonce, expired: now - p.created > TTL || p.status !== 'pending' } : null);
    if (op === 'fail') { if (p) this.sql.exec('UPDATE pend SET status = ? WHERE state = ?', 'error:' + d.error, d.state); return out({ ok: true }); }
    if (op === 'finish') {
      if (!p) return out({ error: 'gone' });
      const id = this.one('SELECT * FROM ident WHERE who = ?', d.who);
      if (id) this.sql.exec('UPDATE ident SET seen = ? WHERE who = ?', now, d.who);
      this.sql.exec('UPDATE pend SET status = ?, who = ?, email = ?, is_new = ? WHERE state = ?', 'done', d.who, d.email || '', id ? 0 : 1, d.state);
      return out({ isNew: !id });
    }
    if (op === 'result') {
      if (!p) return out({ status: 'unknown' });
      if (p.status === 'pending') return out({ status: now - p.created > TTL ? 'expired' : 'pending' });
      if (p.status.startsWith('error:')) return out({ status: 'error', error: p.status.slice(6) });
      if (p.taken) return out({ status: 'taken' });                       // the key is handed out once, then this sign-in is spent
      const id = this.one('SELECT * FROM ident WHERE who = ?', p.who);
      if (!p.is_new) this.sql.exec('UPDATE pend SET taken = 1 WHERE state = ?', d.state);
      return out({ status: 'done', isNew: !id, provider: p.provider, email: p.email, ...(id ? { key: id.sealed } : {}) });
    }
    if (op === 'claim') {
      if (!p || p.status !== 'done' || !p.is_new || p.taken || now - p.created > 2 * TTL) return out({ ok: false, error: 'not_claimable' });
      if (this.one('SELECT who FROM ident WHERE who = ?', p.who)) return out({ ok: false, error: 'already_linked' });
      this.sql.exec('INSERT INTO ident (who, sealed, created, seen, vid) VALUES (?,?,?,?,?)', p.who, d.sealed, now, now, d.vid || null);
      this.sql.exec('UPDATE pend SET taken = 1 WHERE state = ?', d.state);
      return out({ ok: true });
    }
    if (op === 'forget') { if (!/^[a-f0-9]{32}$/.test(d.vid || '')) return out({ ok: false }); this.sql.exec('DELETE FROM ident WHERE vid = ?', d.vid); return out({ ok: true }); }
    return out({ error: 'op' });
  }
}
