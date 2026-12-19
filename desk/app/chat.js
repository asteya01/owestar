/* Owestar Messages: end-to-end encrypted group and 1:1 chats with disappearing snaps and money cards.
   Each chat has a random secret shared only through its invite link. From it the app derives
   - a room id (what the server sees) and
   - an AES-GCM key (never leaves the devices).
   The server (owestar-server, a Cloudflare Worker you deploy) only stores and forwards ciphertext. */

S.chats = S.chats || [];
S.chats.forEach(c => { c.msgs = (c.msgs || []).filter(m => m && m.p && !['plus'].includes(m.p.k)); });   // old builds stored +1s as messages
S.devId = S.devId || ('d' + uid() + uid());
S.settings.chatServer = S.settings.chatServer || (typeof OWESTAR_SERVER !== 'undefined' && OWESTAR_SERVER) || '';
const CONN = {};            // chat id -> { ws, state, retry, typing: {dev: ts}, online: [] }
const KEYS = {};            // chat id -> CryptoKey
const DRAFT = {};           // chat id -> composer text
const REPLY = {}, EDIT = {}, NEWMARK = {}, NEWBELOW = {}, IMG = new Map();
let typingSent = {}, chatQuery = '', convQuery = null, nearBottom = true;
const META = ['plus', 'edit', 'vote', 'unsend', 'pin', 'confirm'];   // messages that change another message instead of showing on their own
const CAP = 1500;
const byTime = (a, b) => a.ts - b.ts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);   // same order on every device, even for ties
const myName = () => (S.me.name && S.me.name !== 'You' ? S.me.name : '');

// ---------- crypto ----------
const bytesToB64u = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const b64uToBytes = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); const bin = atob(s + '==='.slice((s.length + 3) % 4)); return Uint8Array.from(bin, c => c.charCodeAt(0)); };
const sha = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
async function roomOf(secret) { return hex(await sha('owestar-room:' + secret)).slice(0, 32); }
async function keyOf(c) {
  if (!KEYS[c.id]) KEYS[c.id] = await crypto.subtle.importKey('raw', await sha('owestar-key:' + c.secret), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return KEYS[c.id];
}
async function seal(c, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(c), new TextEncoder().encode(JSON.stringify(obj)));
  return { iv: bytesToB64u(iv), c: bytesToB64u(new Uint8Array(ct)) };
}
async function open_(c, iv, ct) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64uToBytes(iv) }, await keyOf(c), b64uToBytes(ct));
  return JSON.parse(new TextDecoder().decode(pt));
}

// ---------- chats ----------
async function newChat({ name, gid, kind, secret, server }) {
  secret = secret || bytesToB64u(crypto.getRandomValues(new Uint8Array(24)));
  const c = { id: 'c' + uid(), name, gid: gid || null, kind: kind || 'group', secret, room: await roomOf(secret), server: server || S.settings.chatServer, msgs: [], since: 0, unread: 0, devNames: {}, reads: {}, created: Date.now(), postExpenses: true, muted: false };
  S.chats.unshift(c); save(); connect(c); return c;
}
const chatFor = gid => S.chats.find(c => c.gid === gid);
const chatById = id => S.chats.find(c => c.id === id);
function inviteFor(c) {
  const blob = bytesToB64u(new TextEncoder().encode(JSON.stringify({ s: c.server, k: c.secret, n: c.name, t: c.kind, f: myName() })));
  const base = (S.settings.shareBase || (OWESTAR_SITE + '/view')).replace(/\/view(\.html)?([#?].*)?$/, '').replace(/[#?].*$/, '');
  return { web: `${base}/join#${blob}`, app: `owestar://join#${blob}` };
}
function parseInvite(text) {
  const m = String(text).trim().match(/(?:join[#?](?:i=)?)?([A-Za-z0-9_-]{40,})\s*$/);
  if (!m) return null;
  try { const d = JSON.parse(new TextDecoder().decode(b64uToBytes(m[1]))); return d && d.s && d.k ? d : null; } catch (e) { return null; }
}
async function joinInvite(text) {
  const d = parseInvite(text); if (!d) { say("That doesn't look like an Owestar invite link."); return null; }
  const room = await roomOf(d.k), have = S.chats.find(c => c.room === room);
  if (have) { go({ v: 'chat', c: have.id }); say('You were already in this chat.'); return have; }
  if (!S.settings.chatServer) S.settings.chatServer = d.s;
  const g = S.groups.find(x => x.name.toLowerCase() === String(d.n).toLowerCase());
  const c = await newChat({ name: d.t === 'duo' && d.f ? d.f : d.n, gid: g ? g.id : null, kind: d.t, secret: d.k, server: d.s });
  go({ v: 'chat', c: c.id }); say(`Joined ${c.name}`);
  setTimeout(() => sendChat(c, { k: 'system', text: `${myName() || 'Someone'} joined the chat` }), 600);
  return c;
}

// ---------- connection ----------
function connect(c) {
  if (!c.server || !window.WebSocket) return;
  const cur = CONN[c.id] || (CONN[c.id] = { state: 'closed', retry: 0, typing: {}, online: [] });
  if (cur.blocked || (cur.ws && (cur.state === 'open' || cur.state === 'connecting'))) return;
  const url = c.server.replace(/^http/, 'ws').replace(/\/+$/, '') + `/r/${c.room}/ws`;
  let ws; try { ws = new WebSocket(url); } catch (e) { cur.state = 'error'; return; }
  cur.ws = ws; cur.state = 'connecting'; cur.sent = {};
  cur.opened = false;
  ws.onopen = () => {
    cur.state = 'open'; cur.retry = 0; cur.opened = true; cur.seen = Date.now(); serverOk();
    ws.send(JSON.stringify({ t: 'hello', dev: S.devId, v: APP_VERSION, since: Math.max(0, c.since - 60000) })); flushOutbox(c); sendProfile(c); if (c.readQ && c.readQ.length) { const q = c.readQ; c.readQ = []; sendRead(c, q); } chatRefresh(c);
    // Heartbeat: a connection can die silently (Wi-Fi to mobile data, sleeping laptop). No reply in 60 s = reconnect.
    clearInterval(cur.beat); cur.beat = setInterval(() => { if (Date.now() - cur.seen > 6e4) { try { ws.close(); } catch (e) {} return; } try { ws.send('{"t":"ping"}'); } catch (e) {} }, 25000);
  };
  ws.onmessage = e => { cur.seen = Date.now(); let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.t === 'pong') return; cur.q = (cur.q || Promise.resolve()).then(() => onWire(c, m)).catch(() => {}); };
  ws.onclose = ev => {
    clearInterval(cur.beat); cur.state = 'closed'; cur.online = []; chatRefresh(c);
    if (ev && ev.code === 4426) { cur.blocked = true; return; }               // server says this app is too old
    if (!cur.opened) serverFailed();
    if (!chatById(c.id) || !NET.online) return;                              // reconnect happens on the 'online' event
    const wait = Math.min(30000, 1000 * 2 ** cur.retry++) * (0.6 + Math.random() * 0.8);
    clearTimeout(cur.timer); cur.timer = setTimeout(() => connect(c), wait);
  };
  ws.onerror = () => { cur.state = 'error'; };
}
function connectAll() { S.chats.forEach(connect); }
async function onWire(c, m) {
  const cur = CONN[c.id];
  if (m.t === 'err' && m.e === 'update') { NET.meta = Object.assign(NET.meta || {}, { min: m.min }); cur.blocked = true; render(); return; }
  if (m.t === 'err' && m.e === 'slow') { if (cur.sent && m.id) delete cur.sent[m.id]; clearTimeout(cur.slow); cur.slow = setTimeout(() => flushOutbox(c), 4000); return; }
  if (m.t === 'hist') {
    for (const r of m.msgs) await ingest(c, r, true);
    (m.reads || []).forEach(r => markRead(c, r.id, r.dev, r.ts));
    cur.online = m.online || []; save(); chatRefresh(c, false, true);
    if (m.more && cur.ws && cur.state === 'open') cur.ws.send(JSON.stringify({ t: 'more', since: c.since }));   // keep paging until caught up
  } else if (m.t === 'msg') { const mineNow = m.dev === S.devId; await ingest(c, m, false); save(); chatRefresh(c, mineNow, true); }
  else if (m.t === 'read') { m.ids.forEach(id => markRead(c, id, m.dev, m.ts)); save(); chatRefresh(c); }
  else if (m.t === 'typing') { cur.typing[m.dev] = Date.now(); chatRefresh(c); setTimeout(() => chatRefresh(c), 4200); }
  else if (m.t === 'online') { cur.online = m.online; chatRefresh(c); }
  else if (m.t === 'del') { const i = c.msgs.findIndex(x => x.id === m.id && x.dev === m.dev); if (i >= 0) { dropMsg(c, i); save(); chatRefresh(c); } }
}
const mentionsMe = p => { const me = myName().toLowerCase(); return !!me && Array.isArray(p.at) && p.at.some(n => String(n).toLowerCase() === me || String(n).toLowerCase() === 'everyone'); };
function mentionNames(c) {
  const g = c.gid && S.groups.find(x => x.id === c.gid), me = myName().toLowerCase();
  const set = new Map(); Object.values(c.devNames || {}).forEach(n => n && set.set(n.toLowerCase(), n));
  if (g) g.members.forEach(m => m.id !== me_(g) && set.set(m.name.toLowerCase(), m.name));
  set.delete(me); set.delete('you'); set.delete('someone');
  return [...set.values()].sort((a, b) => a.localeCompare(b)).concat(c.kind === 'duo' ? [] : ['everyone']);
}
const me_ = g => me(g);
function markRead(c, id, dev, ts) { if (dev === S.devId || (S.myDevs || []).includes(dev)) return; c.reads[id] = c.reads[id] || {}; c.reads[id][dev] = ts; }
function dropMsg(c, i) { const m = c.msgs[i]; if (m.p.imgKey) IDB.del(m.p.imgKey); delete c.reads[m.id]; c.msgs.splice(i, 1); }
// Reactions, edits, votes and unsends point at another message. If it hasn't arrived yet, hold on to them.
function applyMeta(c, r, p, quiet) {
  const tgt = c.msgs.find(x => x.id === p.to);
  if (!tgt) { c.pend = (c.pend || []).filter(x => x.id !== r.id).concat({ id: r.id, ts: r.ts, dev: r.dev, p }).slice(-300); return; }
  if (p.k === 'plus') {
    tgt.plus = tgt.plus || {}; if (p.on) tgt.plus[r.dev] = 1; else delete tgt.plus[r.dev];
    if (!quiet && p.on && tgt.mine && r.dev !== S.devId && !c.muted && S.settings.notify.messages) notify(c.name, VOICE.plusOne(p.n || 'Someone'), { v: 'chat', c: c.id }, 'chat-' + c.id);
  } else if (p.k === 'edit') { if (tgt.dev === r.dev && (!tgt.edited || tgt.edited <= r.ts)) { tgt.p.text = String(p.text || '').slice(0, 4000); tgt.edited = r.ts; } }
  else if (p.k === 'vote') { tgt.votes = tgt.votes || {}; tgt.voteTs = tgt.voteTs || {}; if ((tgt.voteTs[r.dev] || 0) <= r.ts) { tgt.voteTs[r.dev] = r.ts; if (p.i == null || p.i < 0) delete tgt.votes[r.dev]; else tgt.votes[r.dev] = +p.i; } }
  else if (p.k === 'unsend') { if (tgt.dev === r.dev) dropMsg(c, c.msgs.indexOf(tgt)); }
  else if (p.k === 'confirm') { if (!tgt.confirmed) { tgt.confirmed = { by: p.n || 'Someone', ts: r.ts }; confirmInLedger(c, tgt); if (!quiet && tgt.mine && r.dev !== S.devId) notify(...VOICE.confirmed(p.n || 'Someone', formatMoney(tgt.p.amount, tgt.p.cur)), { v: 'chat', c: c.id }, 'chat-' + c.id); } }
  else if (p.k === 'pin') { if ((tgt.pinTs || 0) <= r.ts) { tgt.pinTs = r.ts; tgt.pinned = p.on ? r.ts : 0; tgt.pinBy = p.n; } }
}
async function ingest(c, r, quiet) {
  c.since = Math.max(c.since, r.ts);
  if (c.outbox && c.outbox.length) c.outbox = c.outbox.filter(x => x.id !== r.id);   // the server has it: stop resending
  c.seenIds = c.seenIds || {};
  const have = c.msgs.find(x => x.id === r.id);
  if (have) { if (have.ts !== r.ts) { have.ts = r.ts; c.msgs.sort(byTime); } have.state = 'sent'; return; }
  if (c.seenIds[r.id]) return;                                                  // a reaction or edit we already applied
  let p; try { p = await open_(c, r.iv, r.c); } catch (e) { return; }          // not for us, or tampered
  if (!p || typeof p !== 'object') return;
  if (p.n) c.devNames[r.dev] = String(p.n).slice(0, 40);
  const cur = CONN[c.id]; if (cur && cur.typing) delete cur.typing[r.dev];
  const mine = r.dev === S.devId || (S.myDevs || []).includes(r.dev);
  if (p.k === 'profile') { c.seenIds[r.id] = r.ts; trimSeen(c); if (!mine) setPic(p.n, p.ph); return; }                // someone's profile photo
  if (META.includes(p.k)) { c.seenIds[r.id] = r.ts; trimSeen(c); applyMeta(c, r, p, quiet); return; }
  if ((p.k === 'snap' || p.k === 'photo' || p.k === 'voice') && p.img) { const key = p.k + '_' + r.id; await IDB.put(key, p.img); IMG.set(key, p.img); delete p.img; p.imgKey = key; }
  if (c.msgs.some(x => x.id === r.id)) return;
  c.msgs.push({ id: r.id, ts: r.ts, dev: r.dev, mine, p, exp: r.exp, state: 'sent' });
  c.msgs.sort(byTime);
  if (c.msgs.length > CAP) c.msgs.splice(0, c.msgs.length - CAP).forEach(x => { if (x.p.imgKey) IDB.del(x.p.imgKey); });
  if (c.pend && c.pend.length) { const ready = c.pend.filter(x => x.p.to === r.id); if (ready.length) { c.pend = c.pend.filter(x => x.p.to !== r.id); ready.sort((a, b) => a.ts - b.ts).forEach(x => applyMeta(c, x, x.p, true)); } }
  if (!mine && p.k !== 'system') {
    const viewing = route.v === 'chat' && route.c === c.id && document.hasFocus();
    const forMe = mentionsMe(p);
    if (forMe) c.mentions = (c.mentions || 0) + (viewing ? 0 : 1);
    if (!viewing) { if (!c.unread) NEWMARK[c.id] = r.id; c.unread = (c.unread || 0) + 1; if (!quiet && forMe && S.settings.notify.messages !== false) notify(c.name, `${p.n || 'Someone'} mentioned you: ${String(p.text || '').slice(0, 120)}`, { v: 'chat', c: c.id }, 'chat-' + c.id); else if (!quiet && !c.muted) notifyMessage(c, p); }
    else sendRead(c, [r.id]);
  }
}
const trimSeen = c => { const k = Object.keys(c.seenIds); if (k.length > 3000) k.sort((a, b) => c.seenIds[a] - c.seenIds[b]).slice(0, k.length - 2000).forEach(x => delete c.seenIds[x]); };
async function sendChat(c, p, ttl) {
  if (!c) return;
  p.n = myName() || 'Someone';
  const id = uid() + uid(), m = { id, ts: Date.now(), dev: S.devId, mine: true, p: { ...p }, state: 'sending' };
  if ((META.includes(p.k) || p.k === 'profile')) { c.seenIds = c.seenIds || {}; c.seenIds[id] = m.ts; }
  else {
    if ((p.k === 'snap' || p.k === 'photo' || p.k === 'voice') && p.img) { m.p.imgKey = p.k + '_' + id; await IDB.put(m.p.imgKey, p.img); IMG.set(m.p.imgKey, p.img); delete m.p.img; }
    c.msgs.push(m);
  }
  const sealed = await seal(c, p);
  c.outbox = c.outbox || []; c.outbox.push({ t: 'msg', id, ttl: ttl || 0, ...sealed });
  save(); flushOutbox(c); chatRefresh(c, !(META.includes(p.k) || p.k === 'profile'));
  return m;
}
// Messages stay in the outbox until the server echoes them back, so nothing is lost if the connection drops mid-send.
// Each one is sent once per connection; anything not confirmed within 12 s is sent again.
function flushOutbox(c, force) {
  const cur = CONN[c.id]; if (!cur || cur.state !== 'open' || !c.outbox || !c.outbox.length) return;
  cur.sent = cur.sent || {};
  const now = Date.now();
  for (const x of c.outbox) {
    if (!force && cur.sent[x.id] && now - cur.sent[x.id] < 12000) continue;
    try { cur.ws.send(JSON.stringify(x)); cur.sent[x.id] = now; } catch (e) { break; }
  }
  clearTimeout(cur.resend); cur.resend = setTimeout(() => flushOutbox(c), 12500);
}
function sendRead(c, ids) {
  const cur = CONN[c.id];
  if (cur && cur.state === 'open' && ids.length) { try { cur.ws.send(JSON.stringify({ t: 'read', ids })); return; } catch (e) { /* fall through */ } }
  c.readQ = [...new Set([...(c.readQ || []), ...ids])].slice(-200);       // send once we're connected again
}
function sendTyping(c) { const cur = CONN[c.id]; if (cur && cur.state === 'open' && Date.now() - (typingSent[c.id] || 0) > 2500) { typingSent[c.id] = Date.now(); try { cur.ws.send(JSON.stringify({ t: 'typing' })); } catch (e) { /* closing */ } } }
function openChat(c) {
  c.mentions = 0;
  if (c.unread && !NEWMARK[c.id]) { const firstNew = c.msgs.filter(m => !m.mine && m.p.k !== 'system').slice(-c.unread)[0]; if (firstNew) NEWMARK[c.id] = firstNew.id; }
  const unseen = c.msgs.filter(m => !m.mine && !(c.seenLocal || {})[m.id] && m.p.k !== 'snap').map(m => m.id);
  c.unread = 0; c.seenLocal = c.seenLocal || {}; unseen.forEach(id => { c.seenLocal[id] = 1; }); sendRead(c, unseen); save(); updateBadge();
}
let refreshT = 0;
function chatRefresh(c, scrollDown, arrived) {
  updateBadge();
  if (route.v !== 'chat') { if (route.v !== 'welcome' && wide()) { clearTimeout(refreshT); refreshT = setTimeout(render, 60); } return; }
  if (route.c === c.id && document.hasFocus()) openChat(c);
  // Only jump to the bottom for your own messages, or if you were already at the bottom. Otherwise show "new messages".
  if (scrollDown || (arrived && route.c === c.id && nearBottom)) chatStick = true;
  else if (arrived && route.c === c.id) NEWBELOW[c.id] = (NEWBELOW[c.id] || 0) + 1;
  clearTimeout(refreshT); refreshT = setTimeout(render, 30);
}

// ---------- money cards posted into chats ----------
function postExpenseToChat(g, e, updated) {
  const c = chatFor(g.id); if (!c || !c.postExpenses || e.settle) return;
  let sh = {}; try { sh = splitAmount(e.amount, e.type, e.values); } catch (x) { return; }
  const who = id => id === me(g) ? (myName() || 'Me') : name(g, id);
  sendChat(c, { k: 'expense', desc: e.desc, amount: e.amount, cur: g.cur, cat: e.cat, paidBy: who(mainPayer(e)), shares: Object.fromEntries(Object.entries(sh).map(([id, v]) => [who(id), v])), items: e.items ? e.items.length : 0, updated: !!updated });
}
let REQ_FOR = null;            // the request card someone tapped Pay on, so their payment marks it paid
function postPaymentToChat(parts, method, cents) {
  const seen = new Set();
  parts.forEach(t => { const g = S.groups.find(x => x.id === t.g), c = g && chatFor(g.id); if (!c || seen.has(c.id)) return; seen.add(c.id);
    const who = id => id === me(g) ? (myName() || 'Me') : name(g, id);
    sendChat(c, { k: 'paid', from: who(t.from), to: who(t.to), amount: Math.min(cents, t.amount), cur: g.cur, method, req: REQ_FOR && REQ_FOR.c === c.id ? REQ_FOR.id : undefined }); });
  REQ_FOR = null;
}
function postRequestToChat(c, toName, cents, cur, note) {
  sendChat(c, { k: 'request', to: toName, amount: cents, cur, note, links: payLinksForMe(cents, note).map(l => ({ label: l.label, text: l.text })) });
}

// ---------- screens ----------
let chatStick = true;
const timeOf = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const dayOf = t => { const d = new Date(t), n = new Date(); if (d.toDateString() === n.toDateString()) return 'Today'; const y = new Date(n - day); if (d.toDateString() === y.toDateString()) return 'Yesterday'; return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }); };
const senderName = (c, m) => m.mine ? (myName() || 'You') : (m.p.n || c.devNames[m.dev] || 'Someone');
function chatStatus(c) {
  const last = [...c.msgs].reverse().find(m => m.p.k !== 'plus'); const cur = CONN[c.id] || {};
  const typing = Object.entries(cur.typing || {}).filter(([d, t]) => Date.now() - t < 4000 && d !== S.devId);
  if (typing.length) return { text: `${c.devNames[typing[0][0]] || 'Someone'} is typing…`, cls: 'typing' };
  if (!last) return { text: 'No messages yet', cls: '' };
  const who = last.mine ? 'You: ' : c.kind === 'duo' ? '' : (last.p.n || 'Someone') + ': ';
  if (c.unread && !last.mine) return { text: who + preview(last), cls: 'new' };
  return { text: who + preview(last), cls: '' };
}
function preview(m) { const p = m.p; return p.k === 'text' ? p.text : p.k === 'voice' ? `voice note · ${fmtSecs(p.dur || 0)}` : p.k === 'photo' ? (p.caption ? '📷 ' + p.caption : 'sent a photo') : p.k === 'poll' ? 'poll: ' + p.q : p.k === 'expense' ? `added ${p.desc} · ${formatMoney(p.amount, p.cur)}` : p.k === 'request' ? `asked for ${formatMoney(p.amount, p.cur)}` : p.k === 'paid' ? `${p.from} paid ${p.to} ${formatMoney(p.amount, p.cur)}` : p.k === 'snap' ? (m.mine ? 'sent a Peek' : p.viewed ? 'Peek opened' : 'sent a Peek 👀') : p.text || ''; }
function chatAvatar(c, size) { const g = c.gid && S.groups.find(x => x.id === c.gid); return g ? badge(g, size) : av(c.name, 0, size); }
function chatBalance(c) { const g = c.gid && S.groups.find(x => x.id === c.gid); if (!g) return ''; const n = netBalances(g)[me(g)] || 0; return n ? `<span class="cbal ${n > 0 ? 'pos' : 'neg'}">${n > 0 ? '+' : '−'}${esc(formatMoney(Math.abs(n), g.cur))}</span>` : '<span class="cbal">square</span>'; }
function chatScreen() {
  const lastTs = c => ((c.msgs[c.msgs.length - 1] || {}).ts || c.created);
  const list = S.chats.filter(c => !chatQuery || c.name.toLowerCase().includes(chatQuery.toLowerCase())).sort((a, b) => lastTs(b) - lastTs(a));
  const active = route.c && chatById(route.c);
  if (active) openChat(active);
  const listPane = `<div class="clist ${active && !wide() ? 'hide' : ''}">
    <div class="chead2"><input class="field" id="cq" placeholder="Search chats" value="${esc(chatQuery)}" aria-label="Search chats"><button class="icon" data-a="newchat" title="New chat" aria-label="New chat">${ms('edit_square')}</button></div>
    ${!S.settings.chatServer ? setupCard() : ''}
    ${list.map(c => { const st = chatStatus(c);
      return `<button class="crow ${active && active.id === c.id ? 'on' : ''} ${c.unread ? 'unread' : ''}" data-a="openchat" data-id="${c.id}">${chatAvatar(c, 44)}<div class="grow"><div class="crt"><span class="t ell">${esc(c.name)}</span><span class="faint">${c.msgs.length ? rel2(lastTs(c)) : ''}</span></div><div class="crs"><span class="cst ${st.cls} ell">${esc(st.text)}</span>${c.unread ? `<span class="udot">${c.unread > 9 ? '9+' : c.unread}</span>` : chatBalance(c)}${c.muted ? ms('notifications_off', 15) : ''}</div></div></button>`; }).join('')}
    ${S.settings.chatServer && !S.chats.length ? `<div class="empty">${ms('forum', 30)}<b>No chats yet</b><span>Start a chat for one of your groups, or join with an invite link.</span><button class="gbtn pro sm" data-a="newchat">${ms('add')} New chat</button></div>` : ''}
    ${S.settings.chatServer ? `<div class="joinrow"><input class="field" id="cj" placeholder="Paste an invite link to join" aria-label="Invite link"><button class="gbtn sm" data-a="joinchat">Join</button></div>` : ''}
  </div>`;
  const conv = active ? convPane(active) : (wide() ? `<div class="cconv"><div class="empty" style="margin:auto">${ms('forum', 34)}<b>Pick a chat</b><span>Messages are end-to-end encrypted. Only the people in a chat can read it.</span></div></div>` : '');
  return bar(active && !wide() ? active.name : 'Messages', !!(active && !wide()), active && !wide() ? chatTools(active) : '') + `<div class="chatwrap ${active ? 'inconv' : ''}">${listPane}${conv}</div>`;
}
const rel2 = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'now' : s < 3600 ? Math.floor(s / 60) + 'm' : s < 86400 ? Math.floor(s / 3600) + 'h' : s < 604800 ? Math.floor(s / 86400) + 'd' : sdate(t); };
function chatTools(c) { return `<button class="icon" data-a="chatinvite" data-id="${c.id}" title="Invite people" aria-label="Invite people">${ms('person_add')}</button><button class="icon" data-a="chatmenu" data-id="${c.id}" aria-label="Chat settings">${ms('more_horiz')}</button>`; }
function setupCard() {
  return `<div class="card csetup"><div class="row" style="gap:10px;margin-bottom:8px"><div class="tile" style="--c:#5E5CE6;width:36px;height:36px;border-radius:11px">${ms('cloud')}</div><b class="grow">Turn on Messages</b></div>
    <div class="muted" style="margin-bottom:10px">Messages go through your own free chat server on Cloudflare, end-to-end encrypted. Set it up once (about 2 minutes), then paste its address here. Got an invite link? Paste that instead.</div>
    <label class="flabel" for="cs-name">Your name in chats</label><input class="field" id="cs-name" placeholder="e.g. Jamie" value="${esc(myName())}">
    <label class="flabel" for="cs-url">Chat server address</label><input class="field" id="cs-url" placeholder="https://owestar-chat.yourname.workers.dev" value="">
    <div class="actions"><button class="gbtn pro sm" data-a="savechatserver">Connect</button><button class="gbtn sm" data-a="chathelp">${ms('help')} How to set it up</button></div></div>`;
}
// The tally strip: who owes whom in this chat's group, live, right under the header.
function tallyStrip(c) {
  const g = c.gid && S.groups.find(x => x.id === c.gid); if (!g) return '';
  const tr = settlePlan(g);
  if (!tr.length) return `<div class="tally square">${ms('verified', 16)} Everyone's square in ${esc(g.name)}</div>`;
  return `<div class="tally">${tr.slice(0, 4).map(t => `<button class="tchip ${t.to === me(g) ? 'in' : t.from === me(g) ? 'out' : ''}" data-a="open" data-id="${g.id}" title="Open ${esc(g.name)}">${esc(name(g, t.from))} <span>→</span> ${esc(name(g, t.to))} <b class="num">${esc(formatMoney(t.amount, g.cur))}</b></button>`).join('')}${tr.length > 4 ? `<span class="faint">+${tr.length - 4} more</span>` : ''}</div>`;
}
function convPane(c) {
  const cur = CONN[c.id] || {}, g = c.gid && S.groups.find(x => x.id === c.gid);
  const online = (cur.online || []).filter(d => d !== S.devId).map(d => c.devNames[d]).filter(Boolean);
  const q = convQuery && convQuery.c === c.id ? convQuery.q.trim().toLowerCase() : '';
  const hay = m => [m.p.text, m.p.desc, m.p.note, m.p.caption, m.p.q, ...(m.p.opts || []), senderName(c, m)].filter(Boolean).join(' ').toLowerCase();
  const blk = S.blocked || {}, vis = Object.keys(blk).length ? c.msgs.filter(m => m.dev === S.devId || !blk[m.dev]) : c.msgs;   // people you hid on this device
  const msgs = q ? vis.filter(m => m.p.k !== 'system' && hay(m).includes(q)) : vis;
  let html = '', lastDay = '';
  msgs.forEach((m, i) => {
    const dLabel = dayOf(m.ts); if (dLabel !== lastDay) { html += `<div class="cday"><span>${dLabel}</span></div>`; lastDay = dLabel; }
    if (!q && NEWMARK[c.id] === m.id) html += `<div class="cnew"><span>New messages</span></div>`;
    if (m.p.k === 'system') { html += `<div class="csys">${esc(m.p.text)}</div>`; return; }
    const prev = msgs[i - 1], next = msgs[i + 1];
    const first = q || !prev || prev.dev !== m.dev || prev.p.k === 'system' || m.ts - prev.ts > 5 * 6e4 || dayOf(prev.ts) !== dLabel || NEWMARK[c.id] === m.id;
    const last = q || !next || next.dev !== m.dev || next.p.k === 'system' || next.ts - m.ts > 5 * 6e4 || dayOf(next.ts) !== dLabel || NEWMARK[c.id] === next.id;
    const plus = Object.keys(m.plus || {}), mePlus = plus.includes(S.devId), nm = senderName(c, m);
    const card = ['expense', 'request', 'paid', 'snap', 'poll', 'voice'].includes(m.p.k), photo = m.p.k === 'photo';
    const re = m.p.re ? `<button class="bub-re" data-a="jumpmsg" data-id="${esc(m.p.re.id)}"><b>${esc(m.p.re.n || 'Message')}</b><span>${esc(m.p.re.s || '')}</span></button>` : '';
    html += `<div class="bub-row ${m.mine ? 'me' : 'them'} ${first ? 'first' : ''} ${last ? 'last' : ''} ${!m.mine && mentionsMe(m.p) ? 'mentioned' : ''}" data-id="${m.id}">
      ${!m.mine ? `<div class="bub-av">${last ? av(nm, 1) : ''}</div>` : ''}
      <div class="bub-col">${first && !m.mine && c.kind !== 'duo' ? `<div class="bub-name" style="color:${avColor(nm)}">${esc(nm)}</div>` : ''}
        <div class="bub-line"><div class="${card ? 'bub-card' : photo ? 'bub-photo' : 'bub'}" title="${timeOf(m.ts)}">${re}${msgBody(c, m, g, q)}</div>
          <div class="bub-acts"><button class="plus1 ${mePlus ? 'on' : ''}" data-a="plus1" data-id="${m.id}" title="+1" aria-label="Plus one">+1</button><button class="macts" data-a="msgmenu" data-id="${m.id}" aria-label="More actions" title="Reply, copy, edit, delete">${ms('more_horiz', 16)}</button></div></div>
        ${plus.length ? `<button class="plus-count ${mePlus ? 'on' : ''}" data-a="plus1" data-id="${m.id}" title="${esc(plus.map(d => d === S.devId ? 'You' : c.devNames[d] || 'Someone').join(', '))}">+${plus.length}</button>` : ''}
        ${last || m.pinned ? `<div class="bub-meta">${m.pinned ? ms('push_pin', 12) + ' pinned · ' : ''}${q ? esc(dayOf(m.ts)) + ' · ' : ''}${timeOf(m.ts)}${m.edited ? ' · edited' : ''}${m.state === 'sending' ? (cur.state === 'open' ? ' · sending…' : ' · waiting to send') : ''}</div>` : ''}</div></div>`;
  });
  if (q && !msgs.length) html = `<div class="empty" style="margin:auto">${ms('search_off', 30)}<b>Nothing found</b><span>No messages mention “${esc(convQuery.q)}”.</span></div>`;
  const lastMine = q ? null : [...msgs].reverse().find(m => m.mine && m.p.k !== 'system');
  if (lastMine) { const readers = Object.keys(c.reads[lastMine.id] || {}).map(d => c.devNames[d] || 'Someone'); if (readers.length || lastMine.state === 'sent') html += `<div class="creceipt">${readers.length ? `Seen by ${esc(readers.join(', '))}` : 'Delivered'}</div>`; }
  const typing = Object.entries(cur.typing || {}).filter(([d, ts]) => Date.now() - ts < 4000 && d !== S.devId).map(([d]) => c.devNames[d] || 'Someone');
  if (typing.length && !q) html += `<div class="bub-row them first last"><div class="bub-av">${av(typing[0], 1)}</div><div class="bub-col"><div class="bub typing" aria-label="${esc(typing.join(', '))} typing"><span class="dots"><i></i><i></i><i></i></span></div></div></div>`;
  const status = (cur.state === 'open' || (typeof PRO_PREVIEW !== 'undefined' && PRO_PREVIEW)) ? (online.length ? `<span class="live-dot"></span> ${esc(online.join(', '))} here now` : `${ms('lock', 12)} End-to-end encrypted`) : cur.state === 'connecting' ? 'Connecting…' : `${ms('cloud_off', 13)} Offline · messages send when you're back`;
  const rm = REPLY[c.id] && c.msgs.find(x => x.id === REPLY[c.id]), em = EDIT[c.id] && c.msgs.find(x => x.id === EDIT[c.id]);
  const ctx = em ? `<div class="cctx">${ms('edit', 16)}<div class="grow"><b>Editing your message</b><span>${esc(String(em.p.text || '').slice(0, 90))}</span></div><button class="icon sm" data-a="ctxclose" aria-label="Cancel editing">${ms('close', 16)}</button></div>`
    : rm ? `<div class="cctx">${ms('reply', 16)}<div class="grow"><b>Replying to ${esc(senderName(c, rm))}</b><span>${esc(snippet(rm))}</span></div><button class="icon sm" data-a="ctxclose" aria-label="Cancel reply">${ms('close', 16)}</button></div>` : '';
  const below = NEWBELOW[c.id] ? `<button class="cjump" data-a="jumpend">${ms('arrow_downward', 16)} ${NEWBELOW[c.id]} new message${NEWBELOW[c.id] === 1 ? '' : 's'}</button>` : '';
  const search = convQuery && convQuery.c === c.id ? `<div class="csearch">${ms('search', 18)}<input id="cfind" placeholder="Search this chat" value="${esc(convQuery.q)}" aria-label="Search this chat"><span class="faint">${q ? msgs.length + ' found' : ''}</span><button class="icon sm" data-a="convsearch" aria-label="Close search">${ms('close', 16)}</button></div>` : '';
  const draft = DRAFT[c.id] || '';
  return `<div class="cconv" data-drop="${c.id}">
    ${wide() ? `<div class="chd">${chatAvatar(c, 38)}<div class="grow"><div class="t">${esc(c.name)}</div><div class="cstat">${status}</div></div><button class="icon" data-a="convsearch" title="Search this chat" aria-label="Search this chat">${ms('search')}</button>${g ? `<button class="gbtn sm" data-a="open" data-id="${g.id}">${ms('receipt_long')} Group</button>` : ''}${chatTools(c)}</div>` : `<div class="chd slim"><div class="cstat">${status}</div><button class="icon sm" data-a="convsearch" aria-label="Search this chat">${ms('search', 18)}</button></div>`}
    ${search}${q ? '' : tallyStrip(c) + pinBar(c)}
    <div class="cmsgs" id="cmsgs">${html || (cur.state === 'connecting' && !c.since && !c.msgs.length ? `<div class="skelchat" aria-label="Loading messages"><i class="skel l"></i><i class="skel r"></i><i class="skel l s"></i><i class="skel r s"></i></div>` : '') || `<div class="empty" style="margin:auto">${chatAvatar(c, 60)}<b>${esc(c.name)}</b><span>${c.kind === 'duo' ? 'Say hi.' : 'Invite the group, then say hi.'} New expenses${g ? ` in ${esc(g.name)}` : ''} appear here automatically.</span><button class="gbtn sm tonal" data-a="chatinvite" data-id="${c.id}">${ms('person_add')} Invite people</button></div>`}${below}</div>
    ${ctx}<input type="file" id="cphoto" accept="image/*" multiple hidden>${REC && REC.c === c.id ? `<div class="ccomp rec"><button class="icon" data-a="reccancel" aria-label="Discard recording">${ms('delete', 20)}</button><span class="recdot"></span><span class="num" id="rectime">0:00</span><div class="recwave" id="recwave"></div><button class="sendbtn" data-a="recsend" aria-label="Send voice note">${ms('send', 18)}</button></div>` : `<div class="ccomp"><button class="attach" data-a="chatattach" title="Photo, Peek, poll, request or expense" aria-label="Add a photo, Peek, poll, request or expense">${ms('add', 22)}</button>
      <div class="cinput"><textarea id="cm" rows="1" placeholder="${em ? 'Edit your message' : 'Message ' + esc(c.name)}" autocomplete="off" aria-label="Message" maxlength="4000">${esc(draft)}</textarea></div>
      <button class="sendbtn" data-a="chatsend" ${draft.trim() ? '' : 'hidden'} aria-label="${em ? 'Save edit' : 'Send'}">${ms(em ? 'check' : 'send', 18)}</button>${em ? '' : `<button class="sendbtn mic" data-a="recstart" ${draft.trim() ? 'hidden' : ''} aria-label="Record a voice note" title="Record a voice note">${ms('mic', 20)}</button>`}</div>`}
  </div>`;
}
function pinBar(c) {
  const pins = c.msgs.filter(m => m.pinned).sort((a, b) => b.pinned - a.pinned); if (!pins.length) return '';
  const i = Math.min(PINIDX[c.id] || 0, pins.length - 1), m = pins[i];
  return `<div class="cpin"><button class="grow cpin-b" data-a="jumpmsg" data-id="${m.id}">${ms('push_pin', 16)}<span class="grow"><b>Pinned${pins.length > 1 ? ` · ${i + 1} of ${pins.length}` : ''}</b><span>${esc(snippet(m))}</span></span></button>${pins.length > 1 ? `<button class="icon sm" data-a="pinnext" aria-label="Next pinned message">${ms('expand_more', 18)}</button>` : ''}</div>`;
}
const PINIDX = {};
const snippet = m => { const p = m.p; return (p.k === 'text' ? p.text : preview(m) || '').replace(/\s+/g, ' ').slice(0, 90); };
const mark = (html, q) => q ? html.replace(new RegExp('(' + esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>') : html;
function msgBody(c, m, g, q) {
  const p = m.p, me_ = myName().toLowerCase();
  if (p.k === 'text') return mark(atify(linkify(esc(p.text))), q);
  if (p.k === 'voice') { const w = (p.wave && p.wave.length ? p.wave : Array(36).fill(.4)); return `<div class="voice" data-vid="${m.id}"><button class="vplay" data-a="vplay" data-id="${m.id}" aria-label="Play voice note">${ms(AUD && AUD.id === m.id && !AUD.el.paused ? 'pause' : 'play_arrow', 20)}</button><div class="vwave" style="--p:${AUD && AUD.id === m.id ? AUD.p || 0 : 0}">${w.map((v, i) => `<i class="${AUD && AUD.id === m.id && i / w.length < (AUD.p || 0) ? 'on' : ''}" style="height:${Math.round(12 + v * 88)}%"></i>`).join('')}</div><span class="vdur num">${fmtSecs(p.dur || 0)}</span></div>`; }
  if (p.k === 'photo') return `<button class="photo" data-a="photoview" data-id="${m.id}" aria-label="Open photo${p.caption ? ': ' + esc(p.caption) : ''}"><img data-img="${esc(p.imgKey || '')}" alt="${esc(p.caption || 'Photo')}"${p.w ? ` style="aspect-ratio:${p.w}/${p.h}"` : ''}></button>${p.caption ? `<div class="photocap">${mark(linkify(esc(p.caption)), q)}</div>` : ''}`;
  if (p.k === 'poll') {
    const votes = m.votes || {}, total = Object.keys(votes).length, mine = votes[S.devId];
    return `<div class="poll"><div class="poll-q">${ms('ballot', 20)}<b>${mark(esc(p.q), q)}</b></div>${(p.opts || []).map((o, i) => { const who = Object.entries(votes).filter(([, v]) => v === i).map(([d]) => d === S.devId ? 'You' : c.devNames[d] || 'Someone'); const pct = total ? Math.round(who.length / total * 100) : 0;
      return `<button class="popt ${mine === i ? 'on' : ''}" data-a="vote" data-id="${m.id}" data-i="${i}" aria-pressed="${mine === i}"><i style="width:${pct}%"></i><span class="grow">${esc(o)}</span><span class="pv">${who.length ? `<em>${esc(who.slice(0, 3).join(', '))}${who.length > 3 ? ' +' + (who.length - 3) : ''}</em> ` : ''}${who.length}</span></button>`; }).join('')}<div class="poll-f">${total} vote${total === 1 ? '' : 's'} · tap to ${mine != null ? 'change' : 'vote'}</div></div>`;
  }
  if (p.k === 'snap') {
    const seenBy = Object.keys(c.reads[m.id] || {}).map(d => c.devNames[d] || 'someone').join(', ');
    if (m.mine) return `<div class="peek sent"><div class="peek-glass">${ms('visibility', 22)}</div><div><b>Peek sent</b><span>${seenBy ? 'Seen by ' + esc(seenBy) : 'Not opened yet'}${p.caption ? ' · “' + esc(p.caption) + '”' : ''}</span></div></div>`;
    if (p.viewed || !p.imgKey) return `<div class="peek gone"><div class="peek-glass">${ms('visibility_off', 22)}</div><div><b>Peek opened</b><span>It's gone now</span></div></div>`;
    return `<button class="peek new" data-peek="${m.id}" aria-label="Press and hold to see the Peek"><div class="peek-glass">${ms('visibility', 22)}</div><div><b>Press and hold to peek</b><span>${p.secs ? `Disappears after ${p.secs}s` : 'Disappears when you let go'}</span></div></button>`;
  }
  if (p.k === 'expense') {
    const mine = Object.entries(p.shares || {}).find(([n]) => n.toLowerCase() === (me_ || 'me') || (m.mine && n.toLowerCase() === 'me'));
    return `<div class="stub"><div class="stub-top">${tile(p.cat || 'general', 30)}<span class="grow"><b>${esc(p.desc)}</b>${p.updated ? ' <span class="pill">edited</span>' : ''}<em>${esc(p.paidBy)} paid · split ${Object.keys(p.shares || {}).length} ways${p.items ? ` · ${p.items} items` : ''}</em></span><b class="stub-amt num">${esc(formatMoney(p.amount, p.cur))}</b></div>${mine ? `<div class="stub-bot"><span>Your share</span><b class="num">${esc(formatMoney(mine[1], p.cur))}</b></div>` : ''}</div>`;
  }
  if (p.k === 'request') {
    const forMe = !m.mine && p.to && me_ && p.to.toLowerCase() === me_;
    const settled = c.msgs.some(x => x.p.k === 'paid' && x.ts > m.ts && (x.p.req === m.id || (String(x.p.from).toLowerCase() === String(p.to).toLowerCase() && x.p.amount >= p.amount - 1)));
    if (settled) return `<div class="stub ask done"><div class="stub-top">${ms('request_quote', 26)}<span class="grow"><b>${m.mine ? `You asked ${esc(p.to)}` : `${esc(p.n)} asked ${forMe ? 'you' : esc(p.to)}`}</b><em>${esc(p.note || '')}</em></span><b class="stub-amt num">${esc(formatMoney(p.amount, p.cur))}</b></div><span class="settled-stamp">Paid</span></div>`;
    return `<div class="stub ask"><div class="stub-top">${ms('request_quote', 26)}<span class="grow"><b>${m.mine ? `You asked ${esc(p.to)}` : `${esc(p.n)} is asking${p.to && !forMe ? ' ' + esc(p.to) : ' you'}`}</b><em>${esc(p.note || '')}</em></span><b class="stub-amt num">${esc(formatMoney(p.amount, p.cur))}</b></div>${forMe ? `<div class="stub-bot"><span>Pay in one tap</span><button class="gbtn pro sm" data-a="chatpay" data-id="${m.id}">${ms('payments')} Pay ${esc(formatMoney(p.amount, p.cur))}</button></div>` : ''}</div>`;
  }
  if (p.k === 'paid') {
    const toMe = !m.mine && p.to && me_ && String(p.to).toLowerCase() === me_, cf = m.confirmed;
    // The person who got paid confirms it, so "I already paid you!" never turns into an argument.
    const foot = cf ? `<div class="stub-bot confirm ok">${ms('verified', 16)} ${esc(cf.by)} confirmed they got it</div>`
      : toMe ? `<div class="stub-bot confirm"><span class="grow">Did you get this?</span><button class="gbtn sm pro" data-a="payconfirm" data-id="${m.id}">${ms('check')} Yes, got it</button><button class="gbtn sm" data-a="paynotyet" data-id="${m.id}">Not yet</button></div>`
      : `<div class="stub-bot confirm wait">${ms('schedule', 16)} Waiting for ${esc(p.to)} to confirm</div>`;
    return `<div class="stub paid ${cf ? 'cf' : ''}"><div class="stub-top">${ms('handshake', 26)}<span class="grow"><b>${esc(p.from)} paid ${esc(p.to)}</b><em>${p.method ? 'via ' + esc(METHODS[p.method] || p.method) : 'Payment recorded'}</em></span><b class="stub-amt num">${esc(formatMoney(p.amount, p.cur))}</b></div>${foot}${cf ? '<span class="settled-stamp">Confirmed</span>' : ''}</div>`;
  }
  return esc(p.text || '');
}
const atify = s => s.replace(/(^|\s)@([\p{L}\p{N}_.-]{1,30})/gu, (all, sp, n) => `${sp}<span class="at ${n.toLowerCase() === myName().toLowerCase() || n.toLowerCase() === 'everyone' ? 'me' : ''}">@${n}</span>`);
const fmtSecs = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const linkify = s => s.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
function chatAfterRender() {
  const box = document.getElementById('cmsgs'); if (!box) return;
  const c = chatById(route.c);
  if (chatStick) { box.scrollTop = box.scrollHeight; chatStick = false; if (c) NEWBELOW[c.id] = 0; box.querySelector('.cjump')?.remove(); }
  else if (chatScrollSave != null) box.scrollTop = chatScrollSave;
  nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
  box.addEventListener('scroll', () => {
    chatScrollSave = box.scrollTop; nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
    if (nearBottom && c && NEWBELOW[c.id]) { NEWBELOW[c.id] = 0; box.querySelector('.cjump')?.remove(); }
  }, { passive: true });
  // photos load from the device's own encrypted store after the page is drawn
  box.querySelectorAll('img[data-img]').forEach(async im => {
    const k = im.dataset.img; if (!k) return;
    let src = IMG.get(k); if (!src) { src = await IDB.get(k); if (src) IMG.set(k, src); }
    if (src) { const stick = box.scrollHeight - box.scrollTop - box.clientHeight < 90; im.src = src; if (stick) im.onload = () => { box.scrollTop = box.scrollHeight; }; } else im.closest('.photo')?.classList.add('missing');
  });
  const ta = document.getElementById('cm'); if (ta) grow(ta);
}
const grow = ta => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'; };
function jumpTo(id) {
  const el = document.querySelector(`.bub-row[data-id="${CSS.escape(id)}"]`);
  if (!el) return say('That message is no longer here.');
  el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
}
// ---------- photos (kept, unlike Peeks) ----------
async function sendPhoto(c, file, caption) {
  if (!c || !file || !/^image\//.test(file.type || 'image/')) return say('That file isn\u2019t a photo.');
  try {
    let img = await shrinkImage(file, 1600);
    if (img.length > 1_100_000) img = await shrinkImage(img, 1100);
    const dims = await new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r([4, 3]); i.src = img; });
    await sendChat(c, { k: 'photo', img, w: dims[0], h: dims[1], caption: (caption || '').slice(0, 300) });
  } catch (e) { say('Couldn\u2019t read that photo. Try another one.'); }
}
async function photoView(c, m) {
  const src = IMG.get(m.p.imgKey) || await IDB.get(m.p.imgKey);
  if (!src) return say('This photo is no longer on this device.');
  modal = { kind: 'html', html: () => `<div class="modal lightbox" data-a="closemodal"><div class="lbx" role="dialog" aria-label="Photo"><img src="${src}" alt="${esc(m.p.caption || 'Photo')}"><div class="lbbar"><div class="grow"><b>${esc(senderName(c, m))}</b><span>${esc(dayOf(m.ts))} · ${timeOf(m.ts)}${m.p.caption ? ' · ' + esc(m.p.caption) : ''}</span></div><button class="gbtn sm" data-a="photosave" data-id="${m.id}">${ms('download')} Save</button><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div></div></div>` };
  render();
}
function pollModal() {
  const P = modal.poll;
  return `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="New poll" style="max-width:480px"><div class="mhd">${ms('ballot', 20)}<b class="grow">Ask the group</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd"><label class="flabel" for="pl-q">Question</label><input class="field" id="pl-q" maxlength="200" placeholder="e.g. Where should we eat tonight?" value="${esc(P.q)}">
    <label class="flabel">Options</label>${P.opts.map((o, i) => `<div class="row" style="gap:6px;margin-bottom:6px"><input class="field" style="margin:0" data-po="${i}" maxlength="80" placeholder="Option ${i + 1}" value="${esc(o)}">${P.opts.length > 2 ? `<button class="icon sm" data-a="polldel" data-i="${i}" aria-label="Remove option ${i + 1}">${ms('close', 16)}</button>` : ''}</div>`).join('')}
    ${P.opts.length < 8 ? `<button class="lnk" data-a="polladd">${ms('add', 16)} Add an option</button>` : ''}</div>
    <div class="mft"><span class="faint grow">Everyone can see who voted for what.</span><button class="gbtn pro" data-a="pollsend" ${P.q.trim() && P.opts.filter(o => o.trim()).length >= 2 ? '' : 'disabled'}>${ms('send')} Send poll</button></div></div></div>`;
}
function renameModal(c) {
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Rename chat" style="max-width:420px"><div class="mhd"><b class="grow">Rename chat</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div><div class="mbd"><input class="field" id="rn-name" maxlength="60" value="${esc(c.name)}"><div class="faint">This only changes the name on your devices.</div></div><div class="mft"><button class="gbtn" data-a="closemodal">Cancel</button><button class="gbtn pro" data-a="renamechat" data-id="${c.id}">Save</button></div></div></div>` };
  render(); setTimeout(() => { const i = document.getElementById('rn-name'); if (i) { i.focus(); i.select(); } });
}
function deleteForEveryone(c, m) {
  const i = c.msgs.indexOf(m); if (i < 0) return;
  const queued = (c.outbox || []).some(x => x.id === m.id);
  c.outbox = (c.outbox || []).filter(x => x.id !== m.id);
  dropMsg(c, i);
  if (!queued) {
    const cur = CONN[c.id]; if (cur && cur.state === 'open') { try { cur.ws.send(JSON.stringify({ t: 'del', id: m.id })); } catch (e) { /* the unsend below still covers it */ } }
    sendChat(c, { k: 'unsend', to: m.id });        // reaches people who were offline too
  }
  save(); render();
}
let chatScrollSave = null;

// ---------- Peeks: photos you press and hold to see; they're gone once you let go ----------
let SNAP = null;
async function openSnapCam() {
  modal = { kind: 'snapcam' }; SNAP = { step: 'cam', stream: null, img: null, secs: 0, caption: '' }; render();
  try {
    if (DESK && DESK.askCamera) { const ok = await DESK.askCamera(); if (ok === false) throw Object.assign(new Error('blocked'), { name: 'NotAllowedError' }); }
    SNAP.stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
    render();
  } catch (e) { SNAP.err = e.name === 'NotAllowedError' ? 'Camera access is off. Turn it on in your system settings, or choose a photo instead.' : 'No camera found. You can choose a photo instead.'; render(); }
}
function closeSnapCam() { if (SNAP && SNAP.stream) SNAP.stream.getTracks().forEach(t => t.stop()); SNAP = null; }
function snapCamModal() {
  const s = SNAP || {};
  const body = s.step === 'preview'
    ? `<div class="peekstage"><img src="${s.img}" alt="Your Peek"><input class="peekcap" id="sn-cap" placeholder="Add a caption" value="${esc(s.caption)}" maxlength="80"></div>
       <div class="mft"><span class="faint">They can see it for</span><div class="seg inline">${[0, 3, 10].map(n => `<button data-a="snapsecs" data-n="${n}" aria-pressed="${s.secs === n}">${n ? n + ' seconds' : 'as long as they hold'}</button>`).join('')}</div><span class="grow"></span><button class="gbtn" data-a="snapretake">Retake</button><button class="gbtn pro" data-a="snapsend">${ms('send')} Send Peek</button></div>`
    : `<div class="peekstage">${s.err ? `<div class="empty" style="color:#fff">${ms('no_photography', 30)}<span>${esc(s.err)}</span></div>` : `<video id="sn-video" autoplay playsinline muted class="${S.settings.camMirror ? 'mirror' : ''}"></video>`}</div>
       <div class="mft"><label class="gbtn" style="cursor:pointer">${ms('image')} Choose a photo<input type="file" id="sn-file" accept="image/*" hidden></label><span class="grow"></span>${s.err ? '' : `<button class="gbtn" data-a="snapmirror" aria-pressed="${!!S.settings.camMirror}">${ms('flip')} Mirror</button><button class="gbtn pro" data-a="snapshoot">${ms('photo_camera')} Take photo</button>`}</div>`;
  return `<div class="modal" data-a="closesnap"><div class="mpanel snapmodal" role="dialog" aria-label="Send a Peek"><div class="mhd">${ms('visibility', 20)}<b class="grow">Send a Peek to ${esc((chatById(route.c) || {}).name || '')}</b><button class="icon" data-a="closesnap" aria-label="Close">${ms('close')}</button></div>${body}</div></div>`;
}
function snapAfterRender() { const v = document.getElementById('sn-video'); if (v && SNAP && SNAP.stream) { v.srcObject = SNAP.stream; v.play().catch(() => {}); } }
function snapShoot() {
  const v = document.getElementById('sn-video'); if (!v || !v.videoWidth) return;
  const sc = Math.min(1, 1080 / Math.max(v.videoWidth, v.videoHeight)), cv = document.createElement('canvas'); cv.width = Math.round(v.videoWidth * sc); cv.height = Math.round(v.videoHeight * sc);
  const x = cv.getContext('2d'); if (S.settings.camMirror) { x.translate(cv.width, 0); x.scale(-1, 1); } x.drawImage(v, 0, 0, cv.width, cv.height);
  SNAP.img = cv.toDataURL('image/jpeg', 0.8); SNAP.step = 'preview'; if (SNAP.stream) SNAP.stream.getTracks().forEach(t => t.stop()); SNAP.stream = null; render();
}
// Press and hold to see it. Letting go (or the time limit) ends it for good.
let PEEK = null;
async function peekStart(c, m) {
  const img = await IDB.get(m.p.imgKey); if (!img) { m.p.viewed = true; save(); return render(); }
  const el = document.createElement('div'); el.className = 'peekview'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Peek from ' + (m.p.n || 'a friend'));
  el.innerHTML = `<img src="${img}" alt=""><div class="peektop">${av(m.p.n, 1)}<b>${esc(m.p.n)}</b><span>${timeOf(m.ts)}</span></div>${m.p.caption ? `<div class="peekcapv">${esc(m.p.caption)}</div>` : ''}<div class="peekbar"><i></i></div><div class="peekhint">Let go to close. It won't come back.</div>`;
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
  const secs = m.p.secs || 0, t0 = Date.now();
  PEEK = { c, m, el, timer: secs ? setInterval(() => { const f = (Date.now() - t0) / (secs * 1000); el.querySelector('.peekbar i').style.transform = `scaleX(${Math.max(0, 1 - f)})`; if (f >= 1) peekEnd(); }, 50) : null };
  if (!secs) el.querySelector('.peekbar').style.display = 'none';
}
function peekEnd() {
  if (!PEEK) return; const { c, m, el, timer } = PEEK; PEEK = null; clearInterval(timer);
  el.classList.remove('on'); setTimeout(() => el.remove(), 250);
  m.p.viewed = true; IDB.del(m.p.imgKey); save(); sendRead(c, [m.id]); render();
}
document.addEventListener('pointerdown', ev => { const b = ev.target.closest('[data-peek]'); if (!b) return; ev.preventDefault(); const c = chatById(route.c); const m = c && c.msgs.find(x => x.id === b.dataset.peek); if (m) peekStart(c, m); });
document.addEventListener('pointerup', () => { if (PEEK) peekEnd(); });
document.addEventListener('pointercancel', () => { if (PEEK) peekEnd(); });
document.addEventListener('keydown', ev => { if (ev.key === ' ' && ev.target.matches && ev.target.matches('[data-peek]') && !PEEK && !ev.repeat) { ev.preventDefault(); const c = chatById(route.c); const m = c.msgs.find(x => x.id === ev.target.dataset.peek); if (m) peekStart(c, m); } });
document.addEventListener('keyup', ev => { if (ev.key === ' ' && PEEK) peekEnd(); });

function chatNameModal() {
  return `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Your name" style="max-width:380px">
    <div class="mhd">${ms('forum', 20)}<b class="grow">What should friends call you?</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd"><div class="muted" style="margin:0 0 10px">Your name shows next to your messages. You can change it any time in Settings.</div>
      <input class="field" id="cn-name" autocomplete="given-name" enterkeyhint="done" maxlength="40" placeholder="Your name" aria-label="Your name"></div>
    <div class="mft"><button class="gbtn" data-a="closemodal">Cancel</button><span class="grow"></span><button class="gbtn pro" data-a="chatname">Continue</button></div></div></div>`;
}
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'cn-name') { e.preventDefault(); const b = document.createElement('button'); b.dataset.a = 'chatname'; chatClick('chatname', b); } }, true);
// ---------- events ----------
function chatClick(a, t) {
  const c = chatById(t.dataset.id) || chatById(route.c);
  if (a === 'openchat') { chatStick = true; chatScrollSave = null; go({ v: 'chat', c: t.dataset.id }); return true; }
  if (a === 'newchat') {
    if (!S.settings.chatServer && typeof OWESTAR_SERVER !== 'undefined' && OWESTAR_SERVER) { S.settings.chatServer = OWESTAR_SERVER; save(); }
    if (!S.settings.chatServer) { say('Connect a chat server first.'); return true; }
    if (!myName()) { modal = { kind: 'html', html: chatNameModal }; render(); setTimeout(() => document.getElementById('cn-name')?.focus(), 60); return true; }
    const free = S.groups.filter(g => !chatFor(g.id));
    sheet = { title: 'New chat', opts: [...free.map(g => ({ html: `${badge(g, 26)}<span class="grow">Group chat for ${esc(g.name)}</span><span class="faint">${g.members.length} people</span>`, fn: () => setTimeout(async () => { const nc = await newChat({ name: g.name, gid: g.id }); chatStick = true; go({ v: 'chat', c: nc.id }); setTimeout(() => openInvite(nc), 200); }) })),
      ...S.friends.map(f => ({ html: `${av(f.name, 1)}<span class="grow">Chat with ${esc(f.name)}</span>`, fn: () => setTimeout(async () => { const nc = await newChat({ name: f.name, kind: 'duo' }); go({ v: 'chat', c: nc.id }); setTimeout(() => openInvite(nc), 200); }) }))] };
    render(); return true;
  }
  if (a === 'chatname') { const n = ((document.getElementById('cn-name') || {}).value || '').trim(); if (!n) { say('Type your name so friends know who you are.'); document.getElementById('cn-name')?.focus(); return true; } S.me.name = n.slice(0, 40); save(); modal = null; render(); setTimeout(() => chatClick('newchat', t), 40); return true; }
  if (a === 'joinchat') { const v = document.getElementById('cj').value; joinInvite(v); return true; }
  if (a === 'savechatserver') {
    const n = document.getElementById('cs-name').value.trim(), u = document.getElementById('cs-url').value.trim();
    if (!n) { say('Add your name first.'); return true; }
    S.me.name = n; save();
    if (parseInvite(u)) { joinInvite(u); return true; }
    if (!/^https?:\/\/[^\s]+$/.test(u)) { say('Paste your chat server address (it starts with https://).'); return true; }
    const base = u.replace(/\/+$/, '');
    fetch(base + '/health').then(r => r.text()).then(t => { if (!/Owestar/.test(t)) throw new Error('not owestar'); S.settings.chatServer = base; save(); render(); say('Connected. Start a chat with the pencil button.'); })
      .catch(() => { S.settings.chatServer = base; save(); render(); say("Saved. Couldn't reach it yet; check the address if chats don't connect."); });
    return true;
  }
  if (a === 'chathelp') { modal = { kind: 'html', html: chatHelpModal }; render(); return true; }
  if (a === 'chatinvite') { openInvite(c); return true; }
  if (a === 'copyinvite') { copy(t.dataset.t, 'Invite link copied. Send it to the group.'); return true; }
  if (a === 'chatsend') { if (!c) return true;
    const txt = (DRAFT[c.id] || '').trim(); if (!txt) return true; DRAFT[c.id] = '';
    if (EDIT[c.id]) {
      const m = c.msgs.find(x => x.id === EDIT[c.id]); delete EDIT[c.id];
      if (m && m.p.text !== txt) { m.p.text = txt.slice(0, 4000); m.edited = Date.now(); save(); sendChat(c, { k: 'edit', to: m.id, text: m.p.text }); }
      render();
    } else {
      const p = { k: 'text', text: txt.slice(0, 4000) }, rm = REPLY[c.id] && c.msgs.find(x => x.id === REPLY[c.id]);
      const at = mentionNames(c).filter(n => new RegExp('(^|\\s)@' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}_])', 'iu').test(txt)); if (at.length) p.at = at;
      if (rm) p.re = { id: rm.id, n: senderName(c, rm), s: snippet(rm) };
      delete REPLY[c.id]; sendChat(c, p);
    }
    setTimeout(() => document.getElementById('cm')?.focus()); return true;
  }
  if (a === 'ctxclose') { if (!c) return true; if (EDIT[c.id]) DRAFT[c.id] = ''; delete EDIT[c.id]; delete REPLY[c.id]; render(); setTimeout(() => document.getElementById('cm')?.focus()); return true; }
  if (a === 'jumpmsg') { jumpTo(t.dataset.id); return true; }
  if (a === 'payconfirm') { if (!c) return true; const m = c.msgs.find(x => x.id === t.dataset.id); if (!m) return true; m.confirmed = { by: myName() || 'You', ts: Date.now() }; confirmInLedger(c, m); save(); sendChat(c, { k: 'confirm', to: m.id }); render(); say('Thanks. They can see you confirmed.'); return true; }
  if (a === 'paynotyet') { if (!c) return true; const m = c.msgs.find(x => x.id === t.dataset.id); if (!m) return true; sendChat(c, { k: 'text', text: `@${m.p.from} I don't see the ${formatMoney(m.p.amount, m.p.cur)} yet. Can you check?`, at: [m.p.from], re: { id: m.id, n: m.p.from, s: `${m.p.from} paid ${m.p.to} ${formatMoney(m.p.amount, m.p.cur)}` } }); return true; }
  if (a === 'pinnext') { if (!c) return true; PINIDX[c.id] = ((PINIDX[c.id] || 0) + 1) % c.msgs.filter(m => m.pinned).length; render(); return true; }
  if (a === 'vplay') { if (!c) return true; const m = c.msgs.find(x => x.id === t.dataset.id); if (m) playVoice(c, m); return true; }
  if (a === 'recstart') { if (!c) return true; startRec(c); return true; }
  if (a === 'reccancel') { stopRec(false); return true; }
  if (a === 'recsend') { stopRec(true); return true; }
  if (a === 'mpick') { pickMention(t.dataset.n); return true; }
  if (a === 'jumpend') { if (!c) return true; chatStick = true; NEWBELOW[c.id] = 0; render(); return true; }
  if (a === 'convsearch') { if (!c) return true; convQuery = convQuery && convQuery.c === c.id ? null : { c: c.id, q: '' }; if (!convQuery) chatStick = true; render(); setTimeout(() => document.getElementById('cfind')?.focus()); return true; }
  if (a === 'vote') { if (!c) return true; const m = c.msgs.find(x => x.id === t.dataset.id); if (!m) return true; const i = +t.dataset.i; m.votes = m.votes || {}; m.voteTs = m.voteTs || {}; const off = m.votes[S.devId] === i; if (off) delete m.votes[S.devId]; else m.votes[S.devId] = i; m.voteTs[S.devId] = Date.now(); save(); render(); sendChat(c, { k: 'vote', to: m.id, i: off ? -1 : i }); return true; }
  if (a === 'photoview') { if (!c) return true; const m = c.msgs.find(x => x.id === t.dataset.id); if (m) photoView(c, m); return true; }
  if (a === 'photosave') { if (!c) return true; const m = c.msgs.find(x => x.id === t.dataset.id); const src = m && IMG.get(m.p.imgKey); if (src) { const l = document.createElement('a'); l.href = src; l.download = `owestar-photo-${new Date(m.ts).toISOString().slice(0, 10)}.jpg`; l.click(); } return true; }
  if (a === 'pollnew') { modal = { kind: 'html', html: pollModal, poll: { q: '', opts: ['', ''] } }; render(); setTimeout(() => document.getElementById('pl-q')?.focus()); return true; }
  if (a === 'polladd') { modal.poll.opts.push(''); render(); setTimeout(() => document.querySelector(`[data-po="${modal.poll.opts.length - 1}"]`)?.focus()); return true; }
  if (a === 'polldel') { modal.poll.opts.splice(+t.dataset.i, 1); render(); return true; }
  if (a === 'pollsend') { const P = modal.poll, cc = chatById(route.c); modal = null; sendChat(cc, { k: 'poll', q: P.q.trim(), opts: P.opts.map(o => o.trim()).filter(Boolean).slice(0, 8) }); return true; }
  if (a === 'myphoto') { document.getElementById('myphoto')?.click(); return true; }
  if (a === 'myphotodel') { removeMyPhoto(); return true; }
  if (a === 'photopick') { document.getElementById('cphoto')?.click(); return true; }
  if (a === 'renamechat') { const cc = chatById(t.dataset.id), n = (document.getElementById('rn-name') || {}).value || ''; if (cc && n.trim()) { cc.name = n.trim().slice(0, 60); save(); } modal = null; render(); return true; }
  if (a === 'msgmenu') { if (!c) return true;
    const m = c.msgs.find(x => x.id === t.dataset.id); if (!m) return true;
    const own = m.dev === S.devId, txt = m.p.k === 'text' ? m.p.text : m.p.caption || '', sending = m.state === 'sending';
    sheet = { title: `${senderName(c, m)} · ${dayOf(m.ts)} ${timeOf(m.ts)}`, opts: [
      ...(sending ? [] : [{ icon: 'reply', label: 'Reply', fn: () => { delete EDIT[c.id]; REPLY[c.id] = m.id; setTimeout(() => document.getElementById('cm')?.focus(), 30); } }]),
      ...(txt ? [{ icon: 'content_copy', label: 'Copy text', fn: () => copy(txt, 'Copied') }] : []),
      ...(sending ? [] : [{ icon: 'push_pin', label: m.pinned ? 'Unpin' : 'Pin for everyone', fn: () => { m.pinned = m.pinned ? 0 : Date.now(); m.pinTs = Date.now(); save(); sendChat(c, { k: 'pin', to: m.id, on: !!m.pinned }); } }]),
      ...(own && m.p.k === 'text' && !sending ? [{ icon: 'edit', label: 'Edit', fn: () => { delete REPLY[c.id]; EDIT[c.id] = m.id; DRAFT[c.id] = m.p.text; setTimeout(() => { const i = document.getElementById('cm'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 30); } }] : []),
      ...(own ? [{ icon: 'delete', label: sending ? 'Cancel sending' : 'Delete for everyone', danger: true, fn: () => deleteForEveryone(c, m) }] : []),
      ...(!own && m.dev && m.p.k !== 'system' ? [
        { icon: 'bug_report', label: 'Report this message', danger: true, fn: () => { const body = `I'm reporting a message in an Owestar chat.\n\nFrom: ${senderName(c, m)}\nChat: ${c.name}\nSent: ${dayOf(m.ts)} ${timeOf(m.ts)}\nMessage: ${txt || '(' + m.p.k + ')'}\n\nWhy I'm reporting it:\n`; location.href = 'mailto:' + (typeof OWESTAR_EMAIL !== 'undefined' ? OWESTAR_EMAIL : 'hello@owestar.app') + '?subject=' + encodeURIComponent('Owestar: report a message') + '&body=' + encodeURIComponent(body); } },
        { icon: 'block', label: `Hide ${senderName(c, m)} on this device`, danger: true, fn: () => { S.blocked = S.blocked || {}; S.blocked[m.dev] = senderName(c, m); save(); render(); say(`${senderName(c, m)} is hidden. Undo in the chat menu.`, () => { delete S.blocked[m.dev]; save(); render(); }); } }] : []),
      ...(!own ? [{ icon: 'delete_sweep', label: 'Delete on this device', danger: true, fn: () => { const i = c.msgs.indexOf(m); if (i >= 0) dropMsg(c, i); save(); } }] : [])] };
    render(); return true;
  }
  if (a === 'chatmenu') {
    sheet = { title: c.name, opts: [
      { icon: c.muted ? 'notifications' : 'notifications_off', label: c.muted ? 'Unmute notifications' : 'Mute notifications', fn: () => { c.muted = !c.muted; save(); } },
      { icon: 'receipt_long', label: c.gid ? `Linked to ${(S.groups.find(g => g.id === c.gid) || {}).name}` : 'Link to a group (expense cards)', fn: () => setTimeout(() => pickGroup('Link this chat to…', g => { c.gid = g.id; save(); render(); say(`New ${g.name} expenses will post here`); })) },
      ...(c.gid ? [{ icon: c.postExpenses ? 'toggle_on' : 'toggle_off', label: c.postExpenses ? 'Post new expenses here: on' : 'Post new expenses here: off', fn: () => { c.postExpenses = !c.postExpenses; save(); } }] : []),
      ...(Object.keys(S.blocked || {}).length ? [{ icon: 'visibility', label: `People you hid (${Object.keys(S.blocked).length})`, fn: () => setTimeout(() => { sheet = { title: 'People you hid', opts: Object.keys(S.blocked).map(d => ({ icon: 'visibility', label: `Show ${S.blocked[d]} again`, fn: () => { delete S.blocked[d]; save(); render(); } })) }; render(); }) }] : []),
      { icon: 'search', label: 'Search this chat', fn: () => { convQuery = { c: c.id, q: '' }; setTimeout(() => document.getElementById('cfind')?.focus(), 30); } },
      { icon: 'drive_file_rename_outline', label: 'Rename chat', fn: () => setTimeout(() => renameModal(c)) },
      { icon: 'logout', label: 'Leave chat on this device', danger: true, fn: () => { const i = S.chats.indexOf(c); S.chats.splice(i, 1); const cur = CONN[c.id]; if (cur && cur.ws) { cur.ws.onclose = null; cur.ws.close(); } delete CONN[c.id]; save(); setTimeout(() => { go({ v: 'chat' }); say(`Left ${c.name}`); }); } }] };
    render(); return true;
  }
  if (a === 'chatmoney_unused') {
    const g = c.gid && S.groups.find(x => x.id === c.gid);
    const owed = g ? settlePlan(g).filter(tr => tr.to === me(g)) : [];
    sheet = { title: 'Money', opts: [
      ...owed.map(tr => ({ icon: 'request_quote', label: `Request ${formatMoney(tr.amount, g.cur)} from ${name(g, tr.from)}`, fn: () => postRequestToChat(c, name(g, tr.from), tr.amount, g.cur, g.name) })),
      ...(g ? [{ icon: 'receipt_long', label: `Share ${g.name} balances`, fn: () => sendChat(c, { k: 'text', text: summary(g) }) }, { icon: 'add', label: 'Add an expense to ' + g.name, fn: () => setTimeout(() => { route.g = g.id; openAdd(g, null, null, { v: 'chat', c: c.id }); }) }] : [{ icon: 'link', label: 'Link this chat to a group first', fn: () => setTimeout(() => pickGroup('Link this chat to…', gg => { c.gid = gg.id; save(); render(); })) }])] };
    render(); return true;
  }
  if (a === 'chatpay') { if (!c) return true;
    const m = c.msgs.find(x => x.id === t.dataset.id); if (!m) return true; const p = m.p, f = friendByName(p.n); REQ_FOR = { c: c.id, id: m.id };
    if (f) { payModalFor(f, 'out'); if (modal && modal.parts && !modal.parts.length) { modal = null; } }
    if (!modal) { const link = (p.links || []).find(l => /^https?:|^upi:/.test(l.text)); if (link) { openLink(link.text); say(`Opened ${link.label}. Record it in Owe & pay when it's sent.`); } else say(`${p.n} hasn't added payment details. Pay them directly, then record it.`); }
    return true;
  }
  if (a === 'snapcam') { openSnapCam(); return true; }
  if (a === 'closesnap') { closeSnapCam(); modal = null; render(); return true; }
  if (a === 'snapmirror') { S.settings.camMirror = !S.settings.camMirror; save(); render(); return true; }
  if (a === 'snapshoot') { snapShoot(); return true; }
  if (a === 'snapretake') { closeSnapCam(); openSnapCam(); return true; }
  if (a === 'snapsecs') { SNAP.secs = +t.dataset.n; render(); return true; }
  if (a === 'snapsend') { const cc = chatById(route.c); const img = SNAP.img, secs = SNAP.secs, cap = (document.getElementById('sn-cap') || {}).value || ''; closeSnapCam(); modal = null; sendChat(cc, { k: 'snap', img, secs, caption: cap.trim() }, 864e5); return true; }
  if (a === 'plus1') { if (!c) return true; const m = c.msgs.find(x => x.id === t.dataset.id); if (!m) return true; m.plus = m.plus || {}; const on = !m.plus[S.devId]; if (on) m.plus[S.devId] = 1; else delete m.plus[S.devId]; sendChat(c, { k: 'plus', to: m.id, on }); return true; }
  if (a === 'chatattach') { if (!c) return true;
    const g = c.gid && S.groups.find(x => x.id === c.gid), owed = g ? settlePlan(g).filter(tr => tr.to === me(g)) : [];
    sheet = { title: 'Add to the chat', opts: [{ icon: 'image', html: '<span class="grow"><b>Photo</b> · a receipt, a menu, the view</span>', fn: () => setTimeout(() => document.getElementById('cphoto')?.click()) },
      { icon: 'visibility', html: '<span class="grow"><b>Peek</b> · a photo they hold to see, then it’s gone</span>', fn: () => setTimeout(openSnapCam) },
      ...(c.kind !== 'duo' ? [{ icon: 'ballot', html: '<span class="grow"><b>Poll</b> · where to eat, who’s in, which Airbnb</span>', fn: () => setTimeout(() => chatClick('pollnew', { dataset: {} })) }] : []),
      ...owed.map(tr => ({ icon: 'request_quote', label: `Ask ${name(g, tr.from)} for ${formatMoney(tr.amount, g.cur)}`, fn: () => postRequestToChat(c, name(g, tr.from), tr.amount, g.cur, g.name) })),
      ...(g ? [{ icon: 'add_card', label: 'Add an expense to ' + g.name, fn: () => setTimeout(() => { route.g = g.id; openAdd(g, null, null, { v: 'chat', c: c.id }); }) }, { icon: 'receipt_long', label: `Share the ${g.name} balances`, fn: () => sendChat(c, { k: 'text', text: summary(g) }) }]
        : [{ icon: 'link', label: 'Link this chat to a group (for expenses and requests)', fn: () => setTimeout(() => pickGroup('Link this chat to…', gg => { c.gid = gg.id; save(); render(); })) }])] };
    render(); return true;
  }
  return false;
}
function openInvite(c) {
  const inv = inviteFor(c);
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Invite people"><div class="mhd">${ms('person_add', 20)}<b class="grow">Invite people to ${esc(c.name)}</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd"><div class="muted" style="margin-bottom:12px">Send this link in any chat or email. Friends with Owestar tap it to join. Anyone with the link can read this chat, so share it only with the group.</div>
    <input class="field" readonly value="${esc(inv.web)}" onfocus="this.select()" style="font-size:12.5px">
    <div class="faint">Already in the app? They can paste the link in Messages → Join.</div></div>
    <div class="mft"><button class="gbtn pro" data-a="copyinvite" data-t="${esc(inv.web)}">${ms('content_copy')} Copy invite link</button></div></div></div>` };
  render();
}
function chatHelpModal() {
  return `<div class="modal" data-a="closemodal"><div class="mpanel" style="width:min(640px,calc(100% - 32px))" role="dialog" aria-label="Set up Messages"><div class="mhd">${ms('cloud', 20)}<b class="grow">Set up your free chat server</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
  <div class="mbd" style="max-height:60vh;overflow:auto"><ol class="steps">
    <li><b>Make a free Cloudflare account</b> at dash.cloudflare.com (the same one as your website is fine).</li>
    <li><b>Unzip owestar-server.zip</b> and open a terminal in that folder.</li>
    <li><b>Run these two commands:</b><pre>npx wrangler login
npx wrangler deploy</pre>The first opens your browser to sign in. The second prints your server address, like <code>https://owestar-chat.yourname.workers.dev</code>.</li>
    <li><b>Paste that address</b> in Messages, add your name, and press Connect.</li></ol>
    <div class="muted">Only you need to do this. Friends just tap your invite link. Everything is end-to-end encrypted, so the server only ever stores scrambled data. Cloudflare's free plan covers a lot of chatting.</div></div>
  <div class="mft"><button class="gbtn pro" data-a="closemodal">Got it</button></div></div></div>`;
}
function chatInput(t) {
  if (t.id === 'cm') { const c = chatById(route.c); if (!c) return true; DRAFT[c.id] = t.value; if (!EDIT[c.id]) sendTyping(c); grow(t); const has = !!t.value.trim(), b = app.querySelector('[data-a=chatsend]'), mic = app.querySelector('[data-a=recstart]'); if (b) b.hidden = !has; if (mic) mic.hidden = has; mentionCheck(c, t); return true; }
  if (t.id === 'cfind') { convQuery = { c: route.c, q: t.value }; render(); return true; }
  if (t.id === 'pl-q') { modal.poll.q = t.value; const b = app.querySelector('[data-a=pollsend]'); if (b) b.disabled = !(modal.poll.q.trim() && modal.poll.opts.filter(o => o.trim()).length >= 2); return true; }
  if (t.dataset && t.dataset.po != null) { modal.poll.opts[+t.dataset.po] = t.value; const b = app.querySelector('[data-a=pollsend]'); if (b) b.disabled = !(modal.poll.q.trim() && modal.poll.opts.filter(o => o.trim()).length >= 2); return true; }
  if (t.id === 'rn-name') return true;
  if (t.id === 'cq') { chatQuery = t.value; render(); return true; }
  if (t.id === 'sn-cap') { SNAP.caption = t.value; return true; }
  if (t.id === 'cs-name' || t.id === 'cs-url' || t.id === 'cj') return true;
  return false;
}
async function chatChange(t) {
  if (t.id === 'myphoto' && t.files[0]) { await setMyPhoto(t.files[0]); t.value = ''; return; }
  if (t.id === 'cphoto' && t.files.length) { const c = chatById(route.c); for (const f of [...t.files].slice(0, 10)) await sendPhoto(c, f); t.value = ''; return; }
  if (t.id === 'sn-file' && t.files[0]) { SNAP.img = await shrinkImage(t.files[0], 1080); SNAP.step = 'preview'; if (SNAP.stream) SNAP.stream.getTracks().forEach(x => x.stop()); SNAP.stream = null; render(); }
}
function unreadTotal() { return S.chats.reduce((a, c) => a + (c.unread || 0), 0); }
function updateBadge() { const n = unreadTotal(); if (DESK && DESK.badge) DESK.badge(n); document.title = n ? `(${n}) Owestar` : 'Owestar'; }

// Paste or drop a photo straight into a conversation.
document.addEventListener('paste', ev => {
  if (route.v !== 'chat' || !route.c || !ev.clipboardData || (modal && modal.kind !== undefined)) return;
  const files = [...ev.clipboardData.files].filter(f => /^image\//.test(f.type)); if (!files.length) return;
  ev.preventDefault(); files.slice(0, 10).forEach(f => sendPhoto(chatById(route.c), f));
});
document.addEventListener('dragover', ev => { const z = ev.target.closest && ev.target.closest('[data-drop]'); if (z && [...(ev.dataTransfer.items || [])].some(i => i.kind === 'file')) { ev.preventDefault(); z.classList.add('dropping'); } });
document.addEventListener('dragleave', ev => { const z = ev.target.closest && ev.target.closest('[data-drop]'); if (z && !z.contains(ev.relatedTarget)) z.classList.remove('dropping'); });
document.addEventListener('drop', ev => { const z = ev.target.closest && ev.target.closest('[data-drop]'); if (!z) return; ev.preventDefault(); z.classList.remove('dropping'); const c = chatById(z.dataset.drop); [...ev.dataTransfer.files].filter(f => /^image\//.test(f.type)).slice(0, 10).forEach(f => sendPhoto(c, f)); });
// Esc cancels a reply or edit; Up arrow in an empty box edits your last message.
document.addEventListener('keydown', ev => {
  if (ev.target.id !== 'cm') return; const c = chatById(route.c); if (!c) return;
  if (ev.key === 'Escape' && (REPLY[c.id] || EDIT[c.id])) { ev.stopPropagation(); ev.preventDefault(); if (EDIT[c.id]) DRAFT[c.id] = ''; delete REPLY[c.id]; delete EDIT[c.id]; render(); setTimeout(() => document.getElementById('cm')?.focus()); }
  else if (ev.key === 'ArrowUp' && !ev.target.value) { const m = [...c.msgs].reverse().find(x => x.dev === S.devId && x.p.k === 'text' && x.state === 'sent'); if (m) { ev.preventDefault(); EDIT[c.id] = m.id; DRAFT[c.id] = m.p.text; render(); setTimeout(() => document.getElementById('cm')?.focus()); } }
}, true);
document.addEventListener('contextmenu', ev => { const row = ev.target.closest && ev.target.closest('.bub-row[data-id]'); if (!row || route.v !== 'chat' || ev.target.closest('a')) return; ev.preventDefault(); chatClick('msgmenu', { dataset: { id: row.dataset.id } }); });

// ---------- @mentions ----------
let MPOP = null;
function mentionCheck(c, ta) {
  const before = ta.value.slice(0, ta.selectionStart), m = before.match(/(?:^|\s)@([\p{L}\p{N}_.-]{0,30})$/u);
  const box = document.getElementById('mpop');
  if (!m) { MPOP = null; box && box.remove(); return; }
  const q = m[1].toLowerCase(), list = mentionNames(c).filter(n => n.toLowerCase().startsWith(q)).slice(0, 6);
  if (!list.length) { MPOP = null; box && box.remove(); return; }
  MPOP = { start: before.length - m[1].length - 1, end: ta.selectionStart, list, i: Math.min(MPOP ? MPOP.i : 0, list.length - 1) };
  const html = `<div class="mpop" id="mpop" role="listbox" aria-label="Mention someone">${list.map((n, i) => `<button class="mopt ${i === MPOP.i ? 'on' : ''}" role="option" aria-selected="${i === MPOP.i}" data-a="mpick" data-n="${esc(n)}">${n === 'everyone' ? ms('alternate_email', 18) : av(n, 1)}<span>${n === 'everyone' ? '<b>everyone</b> · notify the whole chat' : esc(n)}</span></button>`).join('')}</div>`;
  if (box) box.outerHTML = html; else ta.closest('.ccomp').insertAdjacentHTML('beforebegin', html);
}
function pickMention(n) {
  const ta = document.getElementById('cm'), c = chatById(route.c); if (!ta || !MPOP || !c) return;
  const v = ta.value, ins = '@' + n + ' ';
  ta.value = v.slice(0, MPOP.start) + ins + v.slice(MPOP.end); const pos = MPOP.start + ins.length;
  DRAFT[c.id] = ta.value; MPOP = null; document.getElementById('mpop')?.remove();
  ta.focus(); ta.setSelectionRange(pos, pos); ta.dispatchEvent(new Event('input', { bubbles: true }));
}
document.addEventListener('keydown', ev => {
  if (ev.target.id !== 'cm' || !MPOP) return;
  if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); ev.stopPropagation(); MPOP.i = (MPOP.i + (ev.key === 'ArrowDown' ? 1 : MPOP.list.length - 1)) % MPOP.list.length; mentionCheck(chatById(route.c), ev.target); }
  else if (ev.key === 'Enter' || ev.key === 'Tab') { ev.preventDefault(); ev.stopPropagation(); pickMention(MPOP.list[MPOP.i]); }
  else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); MPOP = null; document.getElementById('mpop')?.remove(); }
}, true);

// ---------- voice notes ----------
let REC = null, AUD = null;
async function startRec(c) {
  if (REC) return;
  if (!navigator.mediaDevices || !window.MediaRecorder) return say('Voice notes need a newer browser.');
  try {
    if (DESK && DESK.askMic) { const ok = await DESK.askMic(); if (ok === false) throw Object.assign(new Error('blocked'), { name: 'NotAllowedError' }); }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const type = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'].find(x => MediaRecorder.isTypeSupported(x)) || '';
    const rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 });
    const ctx = new (window.AudioContext || window.webkitAudioContext)(), an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(an.fftSize);
    REC = { c: c.id, rec, stream, ctx, chunks: [], t0: Date.now(), levels: [], send: false };
    rec.ondataavailable = e => { if (e.data && e.data.size) REC && REC.chunks.push(e.data); };
    rec.onstop = () => finishRec();
    rec.start(250);
    REC.tick = setInterval(() => {
      an.getByteTimeDomainData(buf); let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v - 128) / 128);
      REC.levels.push(Math.min(1, peak * 1.6));
      const s = (Date.now() - REC.t0) / 1000, tEl = document.getElementById('rectime'), wEl = document.getElementById('recwave');
      if (tEl) tEl.textContent = fmtSecs(s);
      if (wEl) wEl.innerHTML = REC.levels.slice(-48).map(v => `<i style="height:${Math.round(10 + v * 90)}%"></i>`).join('');
      if (s >= 120) stopRec(true);                               // two minutes max
    }, 100);
    render();
  } catch (e) { REC = null; say(e.name === 'NotAllowedError' ? 'Microphone access is off. Turn it on in your system settings to send voice notes.' : 'No microphone found.'); }
}
function stopRec(send) { if (!REC) return; REC.send = send; clearInterval(REC.tick); try { REC.rec.state !== 'inactive' ? REC.rec.stop() : finishRec(); } catch (e) { finishRec(); } }
async function finishRec() {
  const R = REC; if (!R) return; REC = null;
  R.stream.getTracks().forEach(t => t.stop()); try { R.ctx.close(); } catch (e) { /* closed */ }
  render();
  const dur = (Date.now() - R.t0) / 1000;
  if (!R.send) return;
  if (dur < 0.7 || !R.chunks.length) return say('Hold on a little longer to record a voice note.');
  const blob = new Blob(R.chunks, { type: R.rec.mimeType || 'audio/webm' });
  const img = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
  const L = R.levels, n = 40, wave = Array.from({ length: n }, (_, i) => { const a = L.slice(Math.floor(i * L.length / n), Math.max(Math.floor((i + 1) * L.length / n), Math.floor(i * L.length / n) + 1)); return a.length ? +(Math.max(...a)).toFixed(2) : 0; });
  const mx = Math.max(.05, ...wave);
  sendChat(chatById(R.c), { k: 'voice', img, dur: Math.round(dur * 10) / 10, wave: wave.map(v => +(v / mx).toFixed(2)) });
}
async function playVoice(c, m) {
  if (AUD && AUD.id === m.id) { if (AUD.el.paused) AUD.el.play(); else AUD.el.pause(); return render(); }
  if (AUD) { AUD.el.pause(); AUD = null; }
  const src = IMG.get(m.p.imgKey) || await IDB.get(m.p.imgKey);
  if (!src) return say('This voice note is no longer on this device.');
  IMG.set(m.p.imgKey, src);
  const el = new Audio(src); AUD = { id: m.id, el, p: 0 };
  el.ontimeupdate = () => { const d = isFinite(el.duration) ? el.duration : (m.p.dur || 1); AUD.p = Math.min(1, el.currentTime / d); const w = document.querySelector(`[data-vid="${m.id}"]`); if (w) { const bars = w.querySelectorAll('.vwave i'); bars.forEach((b, i) => b.classList.toggle('on', i / bars.length < AUD.p)); w.querySelector('.vdur').textContent = fmtSecs(el.currentTime); } };
  el.onended = () => { AUD = null; render(); };
  el.play().then(render).catch(() => { AUD = null; say('Couldn’t play that voice note.'); });
  if (!m.mine && !(c.heard || {})[m.id]) { c.heard = c.heard || {}; c.heard[m.id] = 1; sendRead(c, [m.id]); save(); }
}

// When a payment is confirmed in chat, mark the matching payment in the group's ledger too.
function confirmInLedger(c, m) {
  const g = c.gid && S.groups.find(x => x.id === c.gid); if (!g) return;
  const lc = s => String(s || '').toLowerCase(), p = m.p;
  const payerIs = e => { const id = mainPayer(e); return lc(name(g, id)) === lc(p.from) || (id === me(g) && lc(p.from) === lc(myName())); };
  const cands = g.expenses.filter(e => e.settle && !e.confirmed && Math.abs(e.amount - p.amount) <= 1 && payerIs(e));
  const e = cands.sort((a, b) => Math.abs(a.date - m.ts) - Math.abs(b.date - m.ts))[0];
  if (e) { e.confirmed = { by: m.confirmed.by, ts: m.confirmed.ts }; (e.hist = e.hist || []).push({ ts: m.confirmed.ts, by: m.confirmed.by, what: 'Confirmed the payment arrived' }); save(); }
}
