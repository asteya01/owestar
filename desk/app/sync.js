/* Owestar sign-in and sync, without passwords. (Continue with Apple or Google is at the end of this file.)
   - Your "account" is a random account key made on your first device. Nobody else, including us, ever has it.
   - To sign in on another device, the first device shows a 10-character code (valid 10 minutes). Typing it on the
     new device hands over the account key, encrypted, through a one-time slot on the server.
   - Your groups, expenses, friends, bills and chat memberships are encrypted with a key derived from the account key
     and stored as one blob in a "vault" on the server. Devices merge changes item by item, so edits made offline on
     two devices both survive. Receipt photos stay on the device that took them. */

const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const randB32 = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => B32[x & 31]).join('');
const normCode = s => String(s || '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V').replace(/[^0-9A-Z]/g, '');
const dashed = (s, n = 5) => s.match(new RegExp(`.{1,${n}}`, 'g')).join('-');
const syncServer = () => (S.sync && S.sync.server) || OWESTAR_SERVER || serverBase();
const deviceName = () => DESK ? ({ darwin: 'Mac', win32: 'Windows PC', linux: 'Linux computer' }[DESK.platform] || 'Computer') : /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone or iPad' : /Android/.test(navigator.userAgent) ? 'Android phone' : 'Web browser';
const SY = { busy: false, timer: 0, poll: 0, err: '', dirty: false, link: null };
const H = new Map();                           // what each item looked like last time, to notice edits and deletions
S.tomb = S.tomb || {};

// ---------- crypto ----------
async function aesKey(label, secret) { return crypto.subtle.importKey('raw', await sha(label + secret), 'AES-GCM', false, ['encrypt', 'decrypt']); }
async function slotId(label, secret) { return hex(await sha(label + secret)).slice(0, 32); }
async function packJSON(key, obj) {
  let bytes = new TextEncoder().encode(JSON.stringify(obj));
  if (window.CompressionStream) bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  return { iv: (window.CompressionStream ? 'z' : 'p') + bytesToB64u(iv), c: bytesToB64u(new Uint8Array(ct)) };
}
async function unpackJSON(key, { iv, c }) {
  const z = iv[0] === 'z';
  let bytes = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64uToBytes(iv.slice(1)) }, key, b64uToBytes(c)));
  if (z) bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return JSON.parse(new TextDecoder().decode(bytes));
}
async function api(path, method = 'GET', body) {
  const r = await fetchT(syncServer() + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }, 15000);
  let j = null; try { j = await r.json(); } catch (e) { /* empty */ }
  if (r.status >= 500) throw Object.assign(new Error('server'), { status: r.status });
  return { status: r.status, j };
}

// ---------- change tracking ----------
const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const without = (o, ks) => { const c = { ...o }; ks.forEach(k => delete c[k]); return c; };
const chatMeta = c => ({ id: c.id, name: c.name, gid: c.gid, kind: c.kind, secret: c.secret, room: c.room, server: c.server, created: c.created, postExpenses: c.postExpenses, muted: c.muted, upd: c.upd });
function items(s) {
  const out = [];
  s.groups.forEach(g => { out.push(['g:' + g.id, g, without(g, ['expenses', 'members', 'upd'])]); g.members.forEach(m => out.push(['m:' + g.id + ':' + m.id, m, without(m, ['upd'])])); g.expenses.forEach(e => out.push(['e:' + e.id, e, without(e, ['upd'])])); });
  (s.bills || []).forEach(b => out.push(['b:' + b.id, b, without(b, ['upd'])]));
  (s.friends || []).forEach(f => out.push(['f:' + f.id, f, without(f, ['upd'])]));
  (s.chats || []).forEach(c => out.push(['c:' + c.id, c, without(chatMeta(c), ['upd'])]));
  if (s.me) out.push(['me', s.me, without(s.me, ['upd'])]);
  return out;
}
function track(stamp) {
  const now = Date.now(), seen = new Set(); let changed = false;
  for (const [k, obj, body] of items(S)) {
    seen.add(k); const h = fnv(JSON.stringify(body));
    if (H.get(k) !== h) { if (stamp) { obj.upd = now; changed = true; } H.set(k, h); }
  }
  for (const k of [...H.keys()]) if (!seen.has(k)) { H.delete(k); if (stamp) { S.tomb[k] = now; changed = true; } }
  return changed;
}
track(false);
window.beforeSave = () => { if (track(true) && S.sync && S.sync.key) SY.dirty = true; };
window.onSaved = () => { if (SY.dirty && S.sync && S.sync.key) { clearTimeout(SY.timer); SY.timer = setTimeout(push, 1500); } };

// ---------- what gets synced, and how two copies combine ----------
const payload = s => ({ v: 1, groups: s.groups, bills: s.bills || [], events: s.events || [], friends: s.friends || [], customCats: s.customCats || [], me: s.me, tomb: s.tomb || {}, mine: s.mine || {}, chats: (s.chats || []).map(chatMeta), myDevs: s.myDevs || [], devices: (s.sync && s.sync.devices) || [], proId: (s.pro && s.pro.id) || null });
function mergeList(la, ra, keyOf, tomb, inner) {
  const map = new Map(); (la || []).forEach(x => map.set(x.id, x));
  (ra || []).forEach(r => { const l = map.get(r.id); if (!l) map.set(r.id, r); else if (inner) map.set(r.id, inner(l, r)); else if ((r.upd || 0) > (l.upd || 0)) map.set(r.id, r); });
  return [...map.values()].filter(x => !(tomb[keyOf(x)] >= (x.upd || 0)));
}
function mergeInto(L, R) {
  const tomb = { ...(L.tomb || {}) }; Object.entries(R.tomb || {}).forEach(([k, t]) => { if (!(tomb[k] >= t)) tomb[k] = t; });
  L.tomb = tomb;
  L.groups = mergeList(L.groups, R.groups, g => 'g:' + g.id, tomb, (l, r) => {
    const top = (r.upd || 0) > (l.upd || 0) ? r : l;
    return { ...top, members: mergeList(l.members, r.members, m => 'm:' + top.id + ':' + m.id, tomb), expenses: mergeList(l.expenses, r.expenses, e => 'e:' + e.id, tomb) };
  });
  L.groups.forEach(g => { g.members = mergeList(g.members, [], m => 'm:' + g.id + ':' + m.id, tomb); g.expenses = mergeList(g.expenses, [], e => 'e:' + e.id, tomb); });
  L.bills = mergeList(L.bills, R.bills, b => 'b:' + b.id, tomb);
  L.events = mergeList(L.events || [], R.events || [], v => 'v:' + v.id, tomb);
  L.friends = mergeList(L.friends, R.friends, f => 'f:' + f.id, tomb);
  const cats = new Map(); [...(L.customCats || []), ...(R.customCats || [])].forEach(c => cats.set(c.id || c.name || JSON.stringify(c), c)); L.customCats = [...cats.values()];
  if (R.me && ((R.me.upd || 0) > ((L.me && L.me.upd) || 0))) L.me = R.me;
  L.mine = { ...(R.mine || {}), ...(L.mine || {}) };
  L.myDevs = [...new Set([...(L.myDevs || []), ...(R.myDevs || []), S.devId])];
  // Pro follows the account: a purchase on one device unlocks every device signed in to it.
  if (R.proId && (!L.pro || !L.pro.id)) { L.pro = { id: R.proId }; setTimeout(() => typeof refreshPro === 'function' && refreshPro(), 300); }
  if (L.sync) { const d = new Map(); [...(L.sync.devices || []), ...(R.devices || [])].forEach(x => { if (!d.has(x.dev) || (x.seen || 0) > (d.get(x.dev).seen || 0)) d.set(x.dev, x); }); L.sync.devices = [...d.values()]; }
  // chat memberships: join chats added on other devices, leave ones left elsewhere
  const localChats = L.chats || [];
  const merged = mergeList(localChats.map(chatMeta), R.chats, c => 'c:' + c.id, tomb);
  L.chats = merged.map(m => { const have = localChats.find(c => c.id === m.id); return have ? Object.assign(have, without(m, ['upd']), { upd: m.upd }) : { ...m, msgs: [], since: 0, unread: 0, devNames: {}, reads: {}, outbox: [] }; });
  localChats.filter(c => !L.chats.includes(c)).forEach(c => { const cur = CONN[c.id]; if (cur && cur.ws) { cur.ws.onclose = null; cur.ws.close(); } delete CONN[c.id]; });
}

// ---------- pull and push ----------
let VK = null;
async function vault() { if (!VK || VK.key !== S.sync.key) VK = { key: S.sync.key, id: await slotId('owestar-vault:', S.sync.key), aes: await aesKey('owestar-vaultkey:', S.sync.key) }; return VK; }
async function applyRemote(doc) {
  const v = await vault(), remote = await unpackJSON(v.aes, doc);
  const before = fnv(JSON.stringify(payload(S)));
  mergeInto(S, remote);
  S.sync.rev = doc.rev;
  track(false);                                  // merged content isn't a new local edit
  const after = fnv(JSON.stringify(payload(S)));
  SY.dirty = after !== fnv(JSON.stringify(payload(Object.assign({}, remote, { sync: { devices: remote.devices } }))));
  syncFriends();
  const tmp = window.onSaved; window.onSaved = null; save(); window.onSaved = tmp;
  if (before !== after) { connectAll(); render(); }
}
function markSeen() { const d = (S.sync.devices = S.sync.devices || []); let me = d.find(x => x.dev === S.devId); if (!me) d.push(me = { dev: S.devId, name: deviceName(), added: Date.now() }); me.seen = Date.now(); me.v = APP_VERSION; }
async function pull() {
  if (!S.sync || !S.sync.key || !NET.online) return;
  const v = await vault();
  const { status, j } = await api(`/v/${v.id}?rev=${S.sync.rev || 0}`);
  if (status !== 200) throw new Error('pull ' + status);
  serverOk();
  if (!j.same && j.rev) await applyRemote(j);
}
async function push() {
  if (!S.sync || !S.sync.key || !NET.online || SY.busy) return;
  SY.busy = true;
  try {
    const v = await vault();
    for (let attempt = 0; attempt < 4; attempt++) {
      markSeen();
      const sealed = await packJSON(v.aes, payload(S));
      const { status, j } = await api(`/v/${v.id}`, 'PUT', { base: S.sync.rev || 0, ...sealed });
      if (status === 200) { S.sync.rev = j.rev; SY.dirty = false; S.sync.last = Date.now(); SY.err = ''; serverOk(); break; }
      if (status === 409) { if (j.rev) await applyRemote(j); else S.sync.rev = 0; continue; }
      if (status === 413) { SY.err = 'Your data is too large to sync. Try exporting and archiving old groups.'; break; }
      throw new Error('push ' + status);
    }
    const tmp = window.onSaved; window.onSaved = null; save(); window.onSaved = tmp;
  } finally { SY.busy = false; if (route.v === 'settings') render(); }
}
async function runSync(quiet) {
  if (!S.sync || !S.sync.key) return;
  try { await pull(); if (SY.dirty) await push(); else { S.sync.last = Date.now(); } SY.err = ''; }
  catch (e) { SY.err = NET.online ? 'Couldn’t reach the server. We’ll keep trying.' : 'Offline. Changes will sync when you reconnect.'; if (NET.online) serverFailed(); if (!quiet) say(SY.err); }
  if (route.v === 'settings') render();
}
window.syncNow = q => runSync(q !== false);
setInterval(() => { if (!document.hidden) runSync(true); }, 45000);
window.addEventListener('focus', () => runSync(true));

// ---------- linking a device ----------
async function ensureAccount(server) {
  if (S.sync && S.sync.key) return;
  S.sync = { key: randB32(32), server: server || syncServer(), rev: 0, devices: [], created: Date.now() };
  S.myDevs = [...new Set([...(S.myDevs || []), S.devId])];
  markSeen(); track(false); SY.dirty = true; save(); await push();
}
async function startLink(server) {
  if (!server && !syncServer()) return askServer(startLink);
  try { await ensureAccount(server); } catch (e) { SY.link = null; S.sync = null; save(); return say('Couldn’t reach the server. Check your connection and try again.'); }
  const code = randB32(10), id = await slotId('owestar-pair:', code), key = await aesKey('owestar-pairkey:', code);
  try {
    const { status, j } = await api(`/p/${id}`, 'PUT', await packJSON(key, { k: S.sync.key, s: S.sync.server, from: myName() || deviceName() }));
    if (status !== 200) throw new Error(status);
    SY.link = { code, id, key, exp: j.exp, done: null };
  } catch (e) { return say('Couldn’t create a code right now. Please try again.'); }
  modal = { kind: 'html', html: linkModal }; render();
  clearInterval(SY.poll);
  SY.poll = setInterval(async () => {
    const L = SY.link; if (!L || !modal) return clearInterval(SY.poll);
    if (Date.now() > L.exp) { clearInterval(SY.poll); return render(); }
    try { const { status, j } = await api(`/p/${L.id}/claim`); if (status === 200 && j.claim) { const who = await unpackJSON(L.key, j.claim); L.done = who.name || 'your other device'; clearInterval(SY.poll); render(); runSync(true); } } catch (e) { /* keep waiting */ }
  }, 2000);
}
function linkModal() {
  const L = SY.link; if (!L) return '';
  const left = Math.max(0, Math.round((L.exp - Date.now()) / 1000));
  let qr = ''; if (window.qrcode) { try { const q = qrcode(0, 'M'); q.addData('OWESTAR:' + L.code); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 1, scalable: true }); } catch (e) { /* skip */ } }
  const body = L.done ? `<div class="permicon ok" style="width:64px;height:64px;border-radius:20px">${ms('check_circle', 32)}</div><h2 style="font-size:20px">Signed in on ${esc(L.done)}</h2><div class="muted" style="margin:8px 0 18px">Your groups and expenses will stay in sync on both devices.</div><button class="gbtn pro wide-btn" data-a="closemodal">Done</button>`
    : left ? `<div class="permicon" style="width:64px;height:64px;border-radius:20px">${ms('devices', 32)}</div><h2 style="font-size:20px">Sign in on your other device</h2>
      <div class="muted" style="margin:8px 0 16px">On the new device, open Owestar, choose <b>I already use Owestar</b> and enter this code.</div>
      <div class="lcode num" aria-label="Code ${L.code.split('').join(' ')}">${dashed(L.code)}</div>
      ${qr ? `<div class="lqr" aria-hidden="true">${qr}</div>` : ''}
      <div class="faint" style="margin-top:12px"><span class="spin"></span> Waiting for your other device · code works for ${Math.ceil(left / 60)} more min</div>
      <div class="actions" style="justify-content:center;margin-top:14px"><button class="gbtn sm" data-a="copylink">${ms('content_copy')} Copy code</button><button class="gbtn sm" data-a="closemodal">Cancel</button></div>`
    : `<h2 style="font-size:20px">That code expired</h2><div class="muted" style="margin:8px 0 18px">Codes last 10 minutes so nobody else can use them.</div><button class="gbtn pro wide-btn" data-a="linkstart">Make a new code</button>`;
  return `<div class="modal"><div class="mpanel" style="max-width:420px"><div class="mbd" style="text-align:center;padding:28px 24px">${body}</div></div></div>`;
}
setInterval(() => { if (modal && modal.html === linkModal && SY.link && !SY.link.done) render(); }, 30000);

function codeModal(err) {
  const needServer = !syncServer();
  return `<div class="modal"><div class="mpanel" style="max-width:440px"><div class="mhd"><b class="grow">Sign in to Owestar</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div><div class="mbd">
    ${socialButtons()}
    <div class="ordiv"><span>or use a code</span></div>
    <div class="muted" style="margin:0 0 14px">On a device where you already use Owestar, open <b>Settings → Your account → Sign in on another device</b>. Then type the code it shows. No password needed.</div>
    <label class="flabel" for="lc-code">Code or account key</label>
    <input class="field lc-in num" id="lc-code" placeholder="XXXXX-XXXXX" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" style="margin:0 0 ${needServer ? 12 : 4}px">
    ${needServer ? `<label class="flabel" for="lc-server">Owestar server</label><input class="field" id="lc-server" placeholder="https://owestar-chat.example.workers.dev" style="margin:0 0 4px">` : ''}
    ${err ? `<div class="ferr" role="alert">${esc(err)}</div>` : ''}
    <button class="gbtn pro wide-btn" data-a="linkjoin" style="margin-top:14px">Sign in</button>
    <div class="faint" style="margin-top:12px;text-align:center">Lost every device? Use the account key you saved instead of a code.</div></div></div></div>`;
}
function askServer(then) {
  modal = { kind: 'html', html: () => `<div class="modal"><div class="mpanel" style="max-width:440px"><div class="mhd"><b class="grow">Connect to your Owestar server</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div><div class="mbd"><div class="muted" style="margin:0 0 12px">Sync and Messages use the same server. Paste its address once and it's remembered.</div><input class="field" id="lc-server" placeholder="https://owestar-chat.example.workers.dev"><button class="gbtn pro wide-btn" data-a="serverok">Continue</button></div></div></div>` };
  SY.after = then; render();
}
async function joinWithCode(raw, server) {
  const code = normCode(raw);
  if (server) server = server.trim().replace(/\/+$/, '');
  const base = server || syncServer();
  if (!base) return 'Enter your Owestar server address too.';
  let key, srv = base;
  if (code.length === 10) {
    try {
      const id = await slotId('owestar-pair:', code), pk = await aesKey('owestar-pairkey:', code);
      const r = await fetchT(base + `/p/${id}`, {}, 12000);
      if (r.status === 404) return 'That code wasn’t found. Check it and try again.';
      if (r.status === 410) return 'That code expired. Make a new one on your other device.';
      if (!r.ok) return 'The server had a problem. Please try again.';
      const d = await unpackJSON(pk, await r.json()); key = d.k; srv = d.s || base;
      SY.claim = { id, pk };
    } catch (e) { return NET.online ? 'Couldn’t reach the server. Please try again.' : 'You’re offline. Connect to the internet to sign in.'; }
  } else if (code.length === 32) key = code;
  else return 'Codes are 10 characters, and account keys are 32.';
  const fresh = !S.welcomed;
  const keep = S.sync;
  S.sync = { key, server: srv, rev: 0, devices: [] };
  if (!S.settings.chatServer) S.settings.chatServer = srv;
  if (fresh) { S.groups = []; S.bills = []; S.friends = []; S.chats = []; S.tomb = {}; H.clear(); }
  try {
    await pull();
    if (!S.sync.rev) { S.sync = keep || null; save(); return 'No account was found for that key.'; }
    S.myDevs = [...new Set([...(S.myDevs || []), S.devId])];
    markSeen(); SY.dirty = true; S.welcomed = true; save(); await push();
    if (SY.claim) { try { await api(`/p/${SY.claim.id}/claim`, 'POST', await packJSON(SY.claim.pk, { name: deviceName() })); } catch (e) { /* the other device just won't see the confirmation */ } SY.claim = null; }
  } catch (e) { S.sync = keep || null; save(); return 'Couldn’t download your data. Please try again.'; }
  modal = null; go({ v: 'home' }); connectAll();
  const n = S.groups.length; say(`Signed in. ${n} group${n === 1 ? '' : 's'} synced to this device.`);
  return null;
}

// ---------- Settings: "Your account" ----------
function accountSettings() {
  const row = (icon, color, t, d, ctl) => `<div class="setrow"><div class="si" style="--c:${color}">${ms(icon)}</div><div class="grow"><div class="st">${t}</div>${d ? `<div class="sd">${d}</div>` : ''}</div>${ctl}</div>`;
  if (!S.sync || !S.sync.key) return `<div class="sec">Your account</div><div class="card setgroup">
    ${row('devices', '#2F7BFF', 'Use Owestar on all your devices', 'Sign in on your phone, laptop or desktop with a one-time code. No password, no email. Everything is end-to-end encrypted.', `<button class="gbtn sm pro" data-a="linkstart">Sign in on another device</button>`)}
    ${row('login', '#1FAF6A', 'Already use Owestar somewhere else?', 'Bring your groups to this device.', `<button class="gbtn sm" data-a="linkcode">Enter a code</button>`)}
    <div style="padding:4px 18px 16px"><div class="faint" style="margin-bottom:10px">Or sign up in one tap, then sign in the same way on any device:</div>${socialButtons()}<div class="faint" style="margin-top:10px;font-size:12.5px">With Apple or Google, the Owestar server keeps your account key locked so it can hand it back to you. Codes keep it only on your devices.</div></div></div>`;
  const devs = (S.sync.devices || []).slice().sort((a, b) => (b.seen || 0) - (a.seen || 0));
  const st = SY.err ? esc(SY.err) : SY.busy ? 'Syncing…' : S.sync.last ? `Synced ${timeAgo(S.sync.last)}` : 'Waiting to sync';
  return `<div class="sec">Your account</div><div class="card setgroup">
    ${row(SY.err ? 'sync_problem' : 'cloud_done', SY.err ? '#E8772E' : '#1FAF6A', 'Sync is on', `${st} · end-to-end encrypted`, `<button class="gbtn sm" data-a="syncnow">Sync now</button>`)}
    <div style="padding:0 18px 10px">${devs.map(d => `<div class="devrow">${ms(/phone|iPhone/.test(d.name) ? 'smartphone' : 'computer', 18)}<span class="grow">${esc(d.name)}${d.dev === S.devId ? ' <span class="faint">(this device)</span>' : ''}</span><span class="faint">${d.dev === S.devId ? 'now' : timeAgo(d.seen)}</span></div>`).join('')}</div>
    ${row('add_to_home_screen', '#2F7BFF', 'Sign in on another device', 'Shows a one-time code to type on the new device.', `<button class="gbtn sm pro" data-a="linkstart">Show code</button>`)}
    ${(() => { const L = S.sync.linked || []; const left = ['apple', 'google'].filter(p => !L.includes(p)); return row('verified_user', '#5E43C8', L.length ? `Signed in with ${L.map(p => PNAME[p]).join(' and ')}` : 'Sign in with Apple or Google', L.length ? `${S.sync.email ? esc(S.sync.email) + ' · ' : ''}Use it on any device instead of a code.` : 'Then sign in on any device in one tap, no code needed.', left.map(p => `<button class="gbtn sm" data-a="social" data-p="${p}">${PNAME[p]}</button>`).join(' ')); })()}
    ${row('key', '#C08A00', 'Account key', 'Save this somewhere safe. It’s the only way back in if you lose every device.', `<button class="gbtn sm" data-a="showkey">Show</button>`)}
    ${row('logout', '#D92D20', 'Sign out of this device', 'Stops syncing here. Choose whether to keep a copy.', `<button class="gbtn sm danger" data-a="signout">Sign out</button>`)}</div>`;
}

function syncClick(a, t) {
  if (a === 'linkstart') { startLink(); return true; }
  if (a === 'linkcode') { modal = { kind: 'html', html: () => codeModal(SY.codeErr) }; SY.codeErr = ''; render(); setTimeout(() => document.getElementById('lc-code')?.focus(), 30); return true; }
  if (a === 'linkjoin') {
    const code = document.getElementById('lc-code')?.value, srv = document.getElementById('lc-server')?.value;
    t.disabled = true; t.textContent = 'Signing in…';
    joinWithCode(code, srv).then(err => { if (err) { SY.codeErr = err; modal = { kind: 'html', html: () => codeModal(SY.codeErr) }; render(); const i = document.getElementById('lc-code'); if (i) { i.value = code; i.focus(); } } });
    return true;
  }
  if (a === 'serverok') { const v = (document.getElementById('lc-server')?.value || '').trim().replace(/\/+$/, ''); if (!/^https?:\/\//.test(v)) { say('Enter the full address, starting with https://'); return true; } S.settings.chatServer = v; save(); modal = null; const f = SY.after; SY.after = null; if (f) f(v); return true; }
  if (a === 'copylink') { const c = SY.link && dashed(SY.link.code); if (c) { (DESK ? DESK.copy(c) : navigator.clipboard.writeText(c)).then(() => say('Code copied')); } return true; }
  if (a === 'syncnow') { runSync(false); return true; }
  if (a === 'showkey') {
    const k = dashed(S.sync.key, 4);
    modal = { kind: 'html', html: () => `<div class="modal"><div class="mpanel" style="max-width:460px"><div class="mhd"><b class="grow">Your account key</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div><div class="mbd">
      <div class="muted" style="margin:0 0 14px">Anyone with this key can see your groups, so keep it private. Use it to sign in if you ever lose all your devices. We can't recover it for you.</div>
      <div class="lkey num">${k}</div>
      <div class="actions" style="margin-top:14px"><button class="gbtn sm" data-a="copykey">${ms('content_copy')} Copy</button><button class="gbtn sm" data-a="savekey">${ms('download')} Save as file</button></div></div></div></div>` };
    render(); return true;
  }
  if (a === 'copykey') { const k = dashed(S.sync.key, 4); (DESK ? DESK.copy(k) : navigator.clipboard.writeText(k)).then(() => say('Account key copied')); return true; }
  if (a === 'savekey') { download('Owestar account key.txt', `Owestar account key\n\n${dashed(S.sync.key, 4)}\n\nKeep this private. To sign in on a new device: Owestar > I already use Owestar > enter this key.\n`, 'text/plain'); return true; }
  if (a === 'signout') {
    sheet = { title: 'Sign out of this device? Your other devices keep everything.', opts: [
      { icon: 'logout', label: 'Sign out, keep a copy here', fn: () => { S.sync = null; save(); setTimeout(() => say('Signed out. Your data is still on this device.')); } },
      { icon: 'delete', label: 'Sign out and remove data from this device', danger: true, fn: () => { S.sync = null; S.groups = []; S.bills = []; S.friends = []; S.chats.forEach(c => { const cur = CONN[c.id]; if (cur && cur.ws) { cur.ws.onclose = null; cur.ws.close(); } }); S.chats = []; S.tomb = {}; track(false); save(); setTimeout(() => { go({ v: 'home' }); say('Signed out and removed from this device.'); }); } }] };
    render(); return true;
  }
  return false;
}
document.addEventListener('keydown', e => { if (e.key !== 'Enter') return; const id = e.target && e.target.id; if (id === 'lc-code' || (id === 'lc-server' && document.querySelector('[data-a="linkjoin"]'))) { e.preventDefault(); document.querySelector('[data-a="linkjoin"]')?.click(); } else if (id === 'lc-server') { e.preventDefault(); document.querySelector('[data-a="serverok"]')?.click(); } });

// ---------- Continue with Google / Continue with Apple ----------
// The browser does the provider's sign-in; this device waits for the server to say who it was (see server auth.js).
// First time: this device's account key is filed under that Google or Apple account. After that, the same sign-in on
// any device brings the same account back, with no codes.
const SOC = { p: null, state: '', poll: 0, t0: 0, err: '', done: null };
const PNAME = { google: 'Google', apple: 'Apple' };
function socialOpen(url) {
  if (!/^https:\/\//.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) return false;
  if (DESK && DESK.openExternal) { DESK.openExternal(url); return true; }
  const w = window.open(url, '_blank'); if (!w) location.href = url; return true;
}
function socialStart(p) {
  const server = syncServer();
  if (!server) { say(`Continue with ${PNAME[p]} switches on once the Owestar server is connected.`, null, { icon: 'info' }); return; }
  const state = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  Object.assign(SOC, { p, state, t0: Date.now(), err: '', done: null, server });
  if (!socialOpen(`${server.replace(/\/+$/, '')}/auth/${p}/start?state=${state}`)) return say('That server address doesn’t look right.');
  modal = { kind: 'html', html: socialModal }; render();
  clearInterval(SOC.poll); SOC.poll = setInterval(socialPoll, 1500);
}
function socialModal() {
  const P = PNAME[SOC.p] || '';
  const body = SOC.err ? `<div class="permicon" style="width:64px;height:64px;border-radius:20px">${ms('error', 30)}</div><h2 style="font-size:20px">Not signed in</h2><div class="muted" style="margin:8px 0 18px">${esc(SOC.err)}</div>
      <div class="actions" style="justify-content:center"><button class="gbtn" data-a="closemodal">Close</button><button class="gbtn pro" data-a="social" data-p="${SOC.p}">Try again</button></div>`
    : `<div class="permicon" style="width:64px;height:64px;border-radius:20px">${ms(SOC.p === 'apple' ? 'smartphone' : 'public', 30)}</div><h2 style="font-size:20px">Continue in your browser</h2>
      <div class="muted" style="margin:8px 0 16px">Choose your ${P} account in the tab that just opened. Owestar picks it up here by itself.</div>
      <div class="faint"><span class="spin"></span> Waiting for ${P}…</div>
      <div class="actions" style="justify-content:center;margin-top:16px"><button class="gbtn sm" data-a="social" data-p="${SOC.p}">Open it again</button><button class="gbtn sm" data-a="socialcancel">Cancel</button></div>`;
  return `<div class="modal"><div class="mpanel" style="max-width:420px"><div class="mbd" style="text-align:center;padding:28px 24px">${body}</div></div></div>`;
}
function socialStop(err) { clearInterval(SOC.poll); SOC.poll = 0; if (err) { SOC.err = err; if (modal && modal.html === socialModal) render(); } }
async function socialPoll() {
  if (!SOC.state || SOC.busy) return;
  if (Date.now() - SOC.t0 > 10 * 6e4) return socialStop('That took too long, so the sign-in was cancelled. Try again.');
  SOC.busy = true;
  try {
    const r = await fetchT(`${SOC.server}/auth/result?state=${SOC.state}`, {}, 10000), j = await r.json().catch(() => ({}));
    if (j.status === 'pending' || j.status === 'unknown') return;
    if (j.status === 'error') return socialStop(j.error === 'cancelled' ? 'You cancelled the sign-in. Nothing changed.' : `${PNAME[SOC.p]} couldn’t confirm it. Try again in a moment.`);
    if (j.status === 'expired' || j.status === 'taken') return socialStop('That sign-in expired. Try again.');
    if (j.status !== 'done') return;
    socialStop(); await socialFinish(j);
  } catch (e) { /* offline for a moment: keep waiting */ }
  finally { SOC.busy = false; }
}
async function socialFinish(j) {
  const P = PNAME[j.provider] || PNAME[SOC.p], state = SOC.state; SOC.state = '';
  const note = () => { S.sync.linked = [...new Set([...(S.sync.linked || []), j.provider])]; if (j.email) S.sync.email = j.email; save(); };
  if (!j.isNew && j.key) {                                     // an existing account: bring it to this device
    const err = await joinWithCode(j.key, SOC.server);
    if (err) { SOC.err = err; modal = { kind: 'html', html: socialModal }; return render(); }
    note(); if (typeof haptic === 'function') haptic('success');
    return;
  }
  try {                                                         // a new sign-in: file this device's account under it
    if (!S.welcomed) { S.welcomed = true; S.groups = S.groups || []; }
    await ensureAccount(SOC.server);
    const r = await fetchT(`${SOC.server}/auth/claim`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ state, key: S.sync.key, vid: (await vault()).id }) }, 12000);
    const k = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(k.error || 'claim');
    note(); modal = null; if (route.v === 'welcome') go({ v: 'home' }); else render();
    if (typeof haptic === 'function') haptic('success');
    say(`Signed in with ${P}. Continue with ${P} on any device to see your groups there.`, null, { icon: 'cloud_done' });
    if (typeof connectAll === 'function') connectAll();
  } catch (e) { SOC.err = e.message === 'already_linked' ? `That ${P} account is already in use. Try again to sign in to it.` : 'Couldn’t finish signing in. Check your connection and try again.'; modal = { kind: 'html', html: socialModal }; render(); }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && SOC.poll) socialPoll(); });
addEventListener('focus', () => { if (SOC.poll) socialPoll(); });
// The two buttons, in the same quiet style everywhere they appear.
const socialButtons = (verb = 'Continue') => `<div class="socbtns"><button class="gbtn wide-btn soc apple" data-a="social" data-p="apple">${ms('smartphone', 18)} ${verb} with Apple</button><button class="gbtn wide-btn soc google" data-a="social" data-p="google">${ms('public', 18)} ${verb} with Google</button></div>`;
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-a]'); if (!t) return;
  if (t.dataset.a === 'social') { e.stopPropagation(); e.preventDefault(); socialStart(t.dataset.p); }
  if (t.dataset.a === 'socialcancel') { e.stopPropagation(); socialStop(); SOC.state = ''; modal = null; render(); } }, true);
