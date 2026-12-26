import { handlePro, Ledger } from './pro.js';
import { handleAuth, Ids, providers } from './auth.js';
import { handleMail } from './mail.js';
import { handleStt } from './stt.js';
import { handleAi } from './ai.js';
export { Ledger, Ids };
// Owestar chat relay. Each chat is one Durable Object ("room"). Messages arrive already encrypted by
// the apps (AES-GCM, key never leaves the devices), so this server only stores and forwards ciphertext.
const MAX = 1_400_000;            // largest message accepted (a photo snap is ~300 KB)
const KEEP = 90 * 864e5;          // ordinary messages are kept 90 days
const MAX_TTL = 7 * 864e5;        // disappearing messages live at most 7 days

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, PUT, POST, DELETE, OPTIONS', 'access-control-allow-headers': 'content-type', 'cache-control': 'no-store' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...CORS } });
// "1.2.0" vs "1.10.0" compared number by number
export const cmpVer = (a, b) => { const x = String(a || '0').split('.').map(n => parseInt(n) || 0), y = String(b || '0').split('.').map(n => parseInt(n) || 0); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
const meta = env => ({ latest: env.LATEST || '1.1.0', min: env.MIN_VERSION || '1.0.0', status: env.STATUS || 'ok', message: env.STATUS_MESSAGE || '', download: env.DOWNLOAD_URL || '', statusPage: env.STATUS_PAGE || '', signIn: providers(env), time: Date.now() });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === '/' || url.pathname === '/health') return new Response('Owestar server is running.', { headers: { 'content-type': 'text/plain', ...CORS } });
    // App version, minimum supported version and service status. Change them with wrangler vars, no code change needed.
    if (url.pathname === '/meta') return json(meta(env));
    // Owestar Pro: checkout, Stripe webhooks, entitlement status, license keys.
    if (url.pathname.startsWith('/pro/')) return handlePro(req, env, url);
    if (url.pathname.startsWith('/auth/')) return handleAuth(req, env, url);
    if (url.pathname.startsWith('/mail/')) return handleMail(req, env, url);
    if (url.pathname === '/stt') return handleStt(req, env, url);                 // voice: say an expense (Deepgram)
    if (url.pathname.startsWith('/ai/')) return handleAi(req, env, url);          // sharper receipt reading (Modal GPU)
    let m = url.pathname.match(/^\/r\/([a-f0-9]{32})\/ws$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
    }
    // Encrypted sync vaults (/v/<id>) and short-lived device pairing slots (/p/<id>, /p/<id>/claim).
    m = url.pathname.match(/^\/(v|p)\/([a-f0-9]{32})(\/claim)?$/);
    if (m) { if (!env.VAULTS) return json({ error: 'sync_not_enabled' }, 503); const r = await env.VAULTS.get(env.VAULTS.idFromName(m[1] + m[2])).fetch(req); const h = new Headers(r.headers); Object.entries(CORS).forEach(([k, v]) => h.set(k, v)); return new Response(r.body, { status: r.status, headers: h }); }
    return new Response('Not found', { status: 404, headers: CORS });
  },
};

export class Room {
  constructor(state, env) {
    this.state = state; this.min = env && env.MIN_VERSION || '';
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS msgs (id TEXT PRIMARY KEY, ts INTEGER, dev TEXT, iv TEXT, c TEXT, exp INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS reads (id TEXT, dev TEXT, ts INTEGER, PRIMARY KEY (id, dev))');
    // Heartbeat: apps send {"t":"ping"} every 25 s; answering here doesn't wake the room from hibernation.
    try { state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}')); } catch (e) { /* older runtime */ }
  }
  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.state.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }
  send(ws, obj) { try { ws.send(JSON.stringify(obj)); } catch (e) { /* socket gone */ } }
  broadcast(obj, except) { const s = JSON.stringify(obj); for (const w of this.state.getWebSockets()) if (w !== except) { try { w.send(s); } catch (e) { /* socket gone */ } } }
  online(except) { const devs = new Set(); for (const w of this.state.getWebSockets()) { if (w === except || w.readyState > 1) continue; const a = w.deserializeAttachment(); if (a && a.dev) devs.add(a.dev); } return [...devs]; }
  page(ws, since, first) {
    // History comes in pages of 500; the app asks for the next page until it has caught up.
    const now = Date.now();
    const msgs = this.sql.exec('SELECT id, ts, dev, iv, c, exp FROM msgs WHERE ts > ? AND exp > ? ORDER BY ts ASC LIMIT 500', since, now).toArray();
    const reads = first ? this.sql.exec('SELECT id, dev, ts FROM reads WHERE ts > ?', since - 864e5).toArray() : [];
    this.send(ws, { t: 'hist', msgs, reads, now, more: msgs.length === 500, online: this.online() });
  }
  async webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > MAX) return this.send(ws, { t: 'err', e: 'Message too large' });
    let m; try { m = JSON.parse(data); } catch (e) { return; }
    const att = ws.deserializeAttachment() || {};
    if (m.t === 'ping') return this.send(ws, { t: 'pong' });
    if (m.t === 'hello') {
      if (this.min && m.v && cmpVer(m.v, this.min) < 0) { this.send(ws, { t: 'err', e: 'update', min: this.min }); try { ws.close(4426, 'Update required'); } catch (e) {} return; }
      const dev = String(m.dev || '').slice(0, 40); ws.serializeAttachment({ dev });
      this.page(ws, +m.since || 0, true);
      this.broadcast({ t: 'online', online: this.online() }, ws);
      return;
    }
    if (!att.dev) return this.send(ws, { t: 'err', e: 'Say hello first' });
    if (m.t === 'more') return this.page(ws, +m.since || 0, false);
    // Flood protection: at most 120 messages in 10 seconds from one connection (bulk-adding expenses posts one card each).
    if (m.t === 'msg') {
      const now = Date.now(), win = (att.win && now - att.win < 1e4) ? att.win : now, n = win === att.win ? (att.n || 0) + 1 : 1;
      ws.serializeAttachment({ ...att, win, n });
      if (n > 120) return this.send(ws, { t: 'err', e: 'slow', id: m.id });
    }
    if (m.t === 'msg') {
      // Every message in a room gets a strictly increasing time, so the order is the same everywhere
      // and history pages (which continue "after this time") never skip a message that shared a millisecond.
      if (this.last == null) this.last = this.sql.exec('SELECT MAX(ts) AS t FROM msgs').one().t || 0;
      const id = String(m.id || '').slice(0, 40), ts = Math.max(Date.now(), this.last + 1);
      if (!id || typeof m.c !== 'string' || typeof m.iv !== 'string') return;
      const exp = ts + (m.ttl ? Math.min(+m.ttl, MAX_TTL) : KEEP);
      const w = this.sql.exec('INSERT OR IGNORE INTO msgs VALUES (?, ?, ?, ?, ?, ?)', id, ts, att.dev, m.iv.slice(0, 64), m.c, exp);
      if (!w.rowsWritten) {                 // a resend after a dropped connection: confirm the stored copy to the sender only
        const old = this.sql.exec('SELECT id, ts, dev, iv, c, exp FROM msgs WHERE id = ?', id).toArray()[0];
        if (old) this.send(ws, { t: 'msg', ...old });
        return;
      }
      this.last = ts;
      this.broadcast({ t: 'msg', id, ts, dev: att.dev, iv: m.iv, c: m.c, exp });
      if (!(await this.state.storage.getAlarm())) await this.state.storage.setAlarm(Date.now() + 36e5);
    } else if (m.t === 'read') {
      const ids = (Array.isArray(m.ids) ? m.ids : [m.id]).map(x => String(x).slice(0, 40)).slice(0, 200), ts = Date.now();
      for (const id of ids) this.sql.exec('INSERT OR REPLACE INTO reads VALUES (?, ?, ?)', id, att.dev, ts);
      this.broadcast({ t: 'read', ids, dev: att.dev, ts }, ws);
    } else if (m.t === 'typing') {
      this.broadcast({ t: 'typing', dev: att.dev, ts: Date.now() }, ws);
    } else if (m.t === 'del') {
      const id = String(m.id || '').slice(0, 40);
      // Only the device that sent a message can delete it, and only real deletions are announced.
      const w = this.sql.exec('DELETE FROM msgs WHERE id = ? AND dev = ?', id, att.dev);
      if (w.rowsWritten) { this.sql.exec('DELETE FROM reads WHERE id = ?', id); this.broadcast({ t: 'del', id, dev: att.dev }); }
      else this.send(ws, { t: 'del', id, dev: att.dev, gone: true });
    }
  }
  async webSocketClose(ws) { try { ws.close(); } catch (e) { /* already closed */ } this.broadcast({ t: 'online', online: this.online(ws) }, ws); }
  async webSocketError(ws) { this.broadcast({ t: 'online', online: this.online(ws) }, ws); }
  async alarm() {
    const now = Date.now();
    this.sql.exec('DELETE FROM msgs WHERE exp < ?', now);
    this.sql.exec('DELETE FROM reads WHERE id NOT IN (SELECT id FROM msgs)');
    const left = this.sql.exec('SELECT COUNT(*) AS n FROM msgs').one().n;
    if (left) await this.state.storage.setAlarm(now + 36e5);
  }
}

// Sync vault and pairing slot. Everything stored here is encrypted on the devices; the server never has the key.
const CHUNK = 900_000, MAX_DOC = 8_000_000, PAIR_TTL = 10 * 6e4;
export class Vault {
  constructor(state) {
    this.state = state; this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS chunks (n INTEGER PRIMARY KEY, v TEXT)');
  }
  get(k) { const r = this.sql.exec('SELECT v FROM meta WHERE k = ?', k).toArray()[0]; return r ? JSON.parse(r.v) : null; }
  set(k, v) { this.sql.exec('INSERT OR REPLACE INTO meta VALUES (?, ?)', k, JSON.stringify(v)); }
  readBlob() { return this.sql.exec('SELECT v FROM chunks ORDER BY n').toArray().map(r => r.v).join(''); }
  writeBlob(s) { this.sql.exec('DELETE FROM chunks'); for (let i = 0, n = 0; i < s.length; i += CHUNK, n++) this.sql.exec('INSERT INTO chunks VALUES (?, ?)', n, s.slice(i, i + CHUNK)); }
  wipe() { this.sql.exec('DELETE FROM meta'); this.sql.exec('DELETE FROM chunks'); }
  async fetch(req) {
    const url = new URL(req.url), pair = url.pathname.startsWith('/p/'), claim = url.pathname.endsWith('/claim');
    const ok = o => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
    const no = (s, e, extra) => new Response(JSON.stringify({ error: e, ...extra }), { status: s, headers: { 'content-type': 'application/json' } });
    let body = null;
    if (req.method === 'PUT' || req.method === 'POST') { const txt = await req.text(); if (txt.length > MAX_DOC) return no(413, 'too_large'); try { body = JSON.parse(txt); } catch (e) { return no(400, 'bad_json'); } }
    if (pair) {
      const slot = this.get('slot');
      if (slot && slot.exp < Date.now()) { this.wipe(); return no(410, 'expired'); }
      if (claim) {
        if (!slot) return no(404, 'not_found');
        if (req.method === 'POST') { if (typeof body.iv !== 'string' || typeof body.c !== 'string') return no(400, 'bad'); this.set('claim', { iv: body.iv, c: body.c, ts: Date.now() }); return ok({ ok: true }); }
        return ok({ claim: this.get('claim') });
      }
      if (req.method === 'PUT') { if (typeof body.iv !== 'string' || typeof body.c !== 'string') return no(400, 'bad'); this.wipe(); this.set('slot', { iv: body.iv, c: body.c, exp: Date.now() + PAIR_TTL }); await this.state.storage.setAlarm(Date.now() + PAIR_TTL + 1000); return ok({ ok: true, exp: Date.now() + PAIR_TTL }); }
      if (!slot) return no(404, 'not_found');
      return ok({ iv: slot.iv, c: slot.c, exp: slot.exp });
    }
    // Account deletion: the vault (or a shared-group vault) is erased for good. The id is derived from a secret only the owner has.
    if (req.method === 'DELETE') { this.wipe(); return ok({ deleted: true }); }
    const doc = this.get('doc') || { rev: 0 };
    if (req.method === 'GET') {
      const have = +url.searchParams.get('rev') || -1;
      if (have === doc.rev) return ok({ rev: doc.rev, same: true });
      return ok(doc.rev ? { rev: doc.rev, iv: doc.iv, c: this.readBlob(), ts: doc.ts } : { rev: 0 });
    }
    if (req.method === 'PUT') {
      if (typeof body.iv !== 'string' || typeof body.c !== 'string') return no(400, 'bad');
      if ((+body.base || 0) !== doc.rev) return no(409, 'conflict', doc.rev ? { rev: doc.rev, iv: doc.iv, c: this.readBlob(), ts: doc.ts } : { rev: 0 });
      const next = { rev: doc.rev + 1, iv: body.iv, ts: Date.now() };
      this.writeBlob(body.c); this.set('doc', next);
      return ok({ rev: next.rev });
    }
    return no(405, 'method');
  }
  async alarm() { const slot = this.get('slot'); if (slot && slot.exp < Date.now()) this.wipe(); }
}
