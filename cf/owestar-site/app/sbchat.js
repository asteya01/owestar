/* sbchat.js — Owestar chat over Supabase (Realtime + REST), loaded after supabase.js and chat.js.
   chat.js talks to its server through a WebSocket-shaped object. For a chat whose server is "sbchat://cloud" we hand it
   SBSocket instead: same messages in, same messages out, so every chat feature (reactions, replies, reads, typing,
   photos, voice, polls, disappearing messages) works unchanged.

   - Sign-in is required (Supabase JWT). Row Level Security lets you read and write only rooms you joined.
   - Messages are encrypted on the device by chat.js. Supabase only stores ciphertext.
   - Live updates come from Supabase Realtime (Phoenix channel over WebSocket). If the socket can't open or drops,
     we poll the table every 3 s, so messages keep flowing and the person never sees a difference.
   - Typing, read receipts and who's online ride on Realtime broadcast + presence (nothing stored). */
const SBCHAT = 'sbchat://cloud';
const NativeWS = window.WebSocket;
const sbcOn = () => typeof SB !== 'undefined' && SB.on() && !!SB.user();
const sbcWsUrl = () => OWESTAR_SUPABASE.url.replace(/^http/, 'ws').replace(/\/+$/, '') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(OWESTAR_SUPABASE.anon) + '&vsn=1.0.0';
let sbcAsked = 0;

class SBSocket {
  constructor(url) {
    this.url = url; this.readyState = 0; this.room = ((url.match(/\/r\/([0-9a-f]{32})\//) || [])[1]) || '';
    this.onopen = this.onmessage = this.onclose = this.onerror = null;
    this.last = 0; this.seen = new Set(); this.online = {}; this.rt = null; this.rtOK = false; this.retry = 0; this.ref = 0; this.dead = false; this.tokenSent = '';
    setTimeout(() => this._start(), 0);
  }
  _emit(m) { if (this.dead || !this.onmessage) return; try { this.onmessage({ data: JSON.stringify(m) }); } catch (e) { } }
  _close(code) { if (this.dead) return; this.dead = true; this.readyState = 3; clearInterval(this.beat); clearInterval(this.poll); clearTimeout(this.rtTimer); try { this.rt && this.rt.close(); } catch (e) { } if (this.onclose) this.onclose({ code }); }
  close() { this._close(1000); }
  async _start() {
    if (!sbcOn()) { if (Date.now() - sbcAsked > 60000) { sbcAsked = Date.now(); try { say('Sign in to use Owestar Cloud chat', null, { icon: 'cloud' }); } catch (e) { } } return this._close(4401); }
    try {
      await SB.req('/rest/v1/rpc/join_room', { method: 'POST', body: { p_room: this.room, p_dev: S.devId } });
    } catch (e) { return this._close(e.status === 401 || e.status === 403 ? 4401 : 1011); }
    if (this.dead) return;
    this.readyState = 1; if (this.onopen) this.onopen({});
    this._realtime(); this.poll = setInterval(() => { if (!this.rtOK && this.readyState === 1) this._hist(this.last, true); }, 3000);
  }
  send(data) {
    let m; try { m = JSON.parse(data); } catch (e) { return; }
    if (this.readyState !== 1) throw new Error('not open');
    if (m.t === 'hello') { this.last = Math.max(0, m.since || 0); this._hist(this.last); }
    else if (m.t === 'more') this._hist(Math.max(this.last, m.since || 0));
    else if (m.t === 'msg') this._post(m);
    else if (m.t === 'ping') this._emit({ t: 'pong' });
    else if (m.t === 'typing') this._bc('typing', { dev: S.devId });
    else if (m.t === 'read') this._bc('read', { dev: S.devId, ids: m.ids || [], ts: Date.now() });
    else if (m.t === 'del') this._del(m.id);
  }
  async _hist(since, quiet) {
    try {
      const rows = await SB.req(`/rest/v1/chat_messages?room=eq.${this.room}&ts=gt.${since}&order=ts.asc&limit=200&select=id,ts,dev,iv,c,exp`);
      const fresh = (rows || []).filter(r => !this.seen.has(r.id) || !quiet);
      (rows || []).forEach(r => { this.seen.add(r.id); this.last = Math.max(this.last, r.ts); });
      if (quiet) fresh.forEach(r => this._emit({ t: 'msg', ...r }));
      else this._emit({ t: 'hist', msgs: rows || [], reads: [], online: Object.keys(this.online), more: (rows || []).length >= 200 });
    } catch (e) { if (e.status === 401) this._close(4401); }
  }
  async _post(m) {
    const row = { id: m.id, room: this.room, dev: S.devId, iv: m.iv, c: m.c, exp: m.ttl ? Date.now() + Math.min(+m.ttl, 30 * 864e5) : null };
    try {
      const r = await SB.req('/rest/v1/chat_messages', { method: 'POST', body: row, prefer: 'return=representation' });
      const x = Array.isArray(r) ? r[0] : r; if (x) { this.seen.add(x.id); this.last = Math.max(this.last, x.ts); this._emit({ t: 'msg', id: x.id, ts: x.ts, dev: x.dev, iv: x.iv, c: x.c, exp: x.exp }); }
    } catch (e) {
      if (e.status === 409) { this._hist(Math.max(0, this.last - 5000), true); return; }                         // it already went through; fetch it back
      if (/slow/i.test(e.message || '') || e.status === 429) { this._emit({ t: 'err', e: 'slow', id: m.id }); return; }
      if (e.status === 401) this._close(4401);
    }
  }
  async _del(id) { try { await SB.req(`/rest/v1/chat_messages?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' }); this._emit({ t: 'del', id, dev: S.devId }); } catch (e) { } }
  // ---- realtime ----
  _realtime() {
    if (this.dead) return;
    let ws; try { ws = new NativeWS(sbcWsUrl()); } catch (e) { return this._rtFail(); }
    this.rt = ws; clearTimeout(this.rtTimer); this.rtTimer = setTimeout(() => { if (!this.rtOK) { try { ws.close(); } catch (e) { } } }, 8000);   // never joined: use polling
    ws.onopen = () => this._join();
    ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } this._rtMsg(m); };
    ws.onclose = () => { if (this.rt === ws) this._rtFail(); };
    ws.onerror = () => { };
  }
  _rtSend(topic, event, payload) { try { if (this.rt && this.rt.readyState === 1) this.rt.send(JSON.stringify({ topic, event, payload, ref: String(++this.ref) })); } catch (e) { } }
  _join() {
    this.topic = 'realtime:owestar-' + this.room; this.tokenSent = (SB.ses && SB.ses.access) || '';
    this._rtSend(this.topic, 'phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: S.devId }, postgres_changes: [{ event: '*', schema: 'public', table: 'chat_messages', filter: 'room=eq.' + this.room }], private: false }, access_token: this.tokenSent });
    clearInterval(this.beat);
    this.beat = setInterval(async () => {
      this._rtSend('phoenix', 'heartbeat', {});
      try { await SB.fresh(); const t = SB.ses && SB.ses.access; if (t && t !== this.tokenSent) { this.tokenSent = t; this._rtSend(this.topic, 'access_token', { access_token: t }); } } catch (e) { }
    }, 25000);
  }
  _rtMsg(m) {
    if (m.event === 'phx_reply' && m.topic === this.topic) {
      if (m.payload && m.payload.status === 'ok' && !this.rtOK) { this.rtOK = true; this.retry = 0; clearTimeout(this.rtTimer); this._rtSend(this.topic, 'presence', { type: 'presence', event: 'track', payload: { dev: S.devId } }); this._hist(Math.max(0, this.last - 2000), true); }
      else if (m.payload && m.payload.status === 'error') { try { this.rt.close(); } catch (e) { } }
    } else if (m.event === 'postgres_changes') {
      const d = (m.payload && m.payload.data) || {};
      if (d.type === 'INSERT' && d.record) { const r = d.record; if (this.seen.has(r.id)) return; this.seen.add(r.id); this.last = Math.max(this.last, r.ts); this._emit({ t: 'msg', id: r.id, ts: r.ts, dev: r.dev, iv: r.iv, c: r.c, exp: r.exp }); }
      else if (d.type === 'DELETE' && d.old_record) this._emit({ t: 'del', id: d.old_record.id, dev: d.old_record.dev });
    } else if (m.event === 'broadcast') {
      const b = m.payload || {}, p = b.payload || {};
      if (b.event === 'typing' && p.dev !== S.devId) this._emit({ t: 'typing', dev: p.dev });
      else if (b.event === 'read' && p.dev !== S.devId) this._emit({ t: 'read', dev: p.dev, ids: p.ids || [], ts: p.ts || Date.now() });
    } else if (m.event === 'presence_state') { this.online = {}; Object.keys(m.payload || {}).forEach(k => { this.online[k] = 1; }); this._emit({ t: 'online', online: Object.keys(this.online) }); }
    else if (m.event === 'presence_diff') { const p = m.payload || {}; Object.keys(p.joins || {}).forEach(k => { this.online[k] = 1; }); Object.keys(p.leaves || {}).forEach(k => { delete this.online[k]; }); this._emit({ t: 'online', online: Object.keys(this.online) }); }
  }
  _bc(event, payload) { if (this.rtOK) this._rtSend(this.topic, 'broadcast', { type: 'broadcast', event, payload }); }
  _rtFail() {
    this.rtOK = false; clearInterval(this.beat); if (this.dead) return;
    const wait = Math.min(30000, 1500 * 2 ** this.retry++) * (0.6 + Math.random() * 0.8);
    clearTimeout(this.rtRetry); this.rtRetry = setTimeout(() => this._realtime(), wait);
  }
}
window.WebSocket = new Proxy(NativeWS, { construct(T, args) { return /^sbchat:/.test(String(args[0])) ? new SBSocket(String(args[0])) : new T(...args); } });

// New chats use Owestar Cloud when it is set up and you are signed in (people can still choose the classic server in Settings).
{ const _n = newChat; newChat = function (o) { o = o || {}; if (!o.server && sbcOn() && S.settings.chatBackend !== 'classic') o.server = SBCHAT; return _n.call(this, o); }; }
// Signing in later wakes any cloud chats that were waiting for a session.
{ const _t = SB.take.bind(SB); SB.take = function (j) { const r = _t(j); if (r) setTimeout(() => { try { S.chats.filter(c => c.server === SBCHAT).forEach(c => { const cur = CONN[c.id]; if (cur) { cur.retry = 0; } connect(c); }); } catch (e) { } }, 300); return r; }; }
