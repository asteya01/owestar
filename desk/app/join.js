/* Shared groups: "Invite people" (a link and a QR code) and "Join this group".
   A shared group gets its own end-to-end encrypted vault on the server, keyed by a secret that lives only in the
   invite link. Everyone who has the link reads and writes the same group, with the same item-by-item merge as
   account sync, so edits made offline by two people both survive. No account is needed to join.
   The server only ever sees ciphertext. "Stop sharing" erases the vault; everybody keeps their own copy. */

const GS = { timer: 0, busy: {}, hash: new Map(), gk: new Map(), join: null, poll: 0 };
S.mine = S.mine || {};          // which member of each shared group is you on this account: { groupId: memberId }
S.tombG = S.tombG || {};        // which group each deleted item belonged to, so deletions travel with the group

const gsKey = g => aesKey('owestar-groupkey:', g.share.k);
const gsSlot = g => slotId('owestar-group:', g.share.k);
const gsSrv = g => (g.share.s || syncServer() || '').replace(/\/+$/, '');
async function gsApi(g, method, body, rev) {
  const id = await gsSlot(g);
  const r = await fetchT(gsSrv(g) + `/v/${id}` + (method === 'GET' ? `?rev=${rev || 0}` : ''), { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }, 15000);
  let j = null; try { j = await r.json(); } catch (e) { /* empty */ }
  if (r.status >= 500) throw Object.assign(new Error('server'), { status: r.status });
  return { status: r.status, j };
}
const gsStable = o => Array.isArray(o) ? '[' + o.map(gsStable).join(',') + ']' : o && typeof o === 'object' ? '{' + Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + gsStable(o[k])).join(',') + '}' : JSON.stringify(o);
function gsTomb(g) {
  const t = {};
  Object.entries(S.tomb || {}).forEach(([k, v]) => { if (k === 'g:' + g.id || k.startsWith('m:' + g.id + ':') || S.tombG[k] === g.id) t[k] = v; });
  return t;
}
// The group as it is shared: no personal fields, no sync bookkeeping.
function gsPayload(g) {
  const c = JSON.parse(JSON.stringify(g)); c.share = { k: g.share.k, s: g.share.s };
  c.members.sort((a, b) => (a.id < b.id ? -1 : 1)); c.expenses.sort((a, b) => (a.id < b.id ? -1 : 1));
  return { v: 1, group: c, tomb: gsTomb(g) };
}
const gsHash = g => fnv(gsStable(gsPayload(g)));

// ---------- merging what others changed ----------
function gsMerge(g, R) {
  const tomb = S.tomb = S.tomb || {};
  Object.entries(R.tomb || {}).forEach(([k, t]) => { if (!(tomb[k] >= t)) { tomb[k] = t; if (!k.startsWith('g:') && !k.startsWith('m:')) S.tombG[k] = g.id; } });
  const r = R.group, top = (r.upd || 0) > (g.upd || 0) ? r : g;
  const members = mergeList(g.members, r.members, m => 'm:' + g.id + ':' + m.id, tomb);
  const expenses = mergeList(g.expenses, r.expenses, e => 'e:' + e.id, tomb);
  const idx = S.groups.indexOf(g), share = g.share;
  const merged = { ...top, share, members, expenses };
  if (idx >= 0) S.groups[idx] = merged;
  return merged;
}
function gsActivity(g, before) {
  const had = new Set(before), fresh = g.expenses.filter(e => !had.has(e.id) && !e.settle);
  if (!fresh.length) return;
  const e = fresh[fresh.length - 1], payer = Object.keys(e.payers || {})[0], who = payer ? name(g, payer) : 'Someone';
  const title = g.name, body = fresh.length > 1 ? `${fresh.length} new expenses` : `${payer === me(g) ? 'You' : who} added ${e.desc} · ${formatMoney(e.amount, g.cur)}`;
  if (!document.hidden) say(`${title}: ${body}`); else if (typeof notify === 'function') notify(title, body, { v: 'group', g: g.id }, 'gs-' + g.id);
}

// ---------- pull and push ----------
async function gsPull(g, quiet) {
  if (!g.share || !NET.online) return;
  const { status, j } = await gsApi(g, 'GET', null, g.share.rev || 0);
  if (status === 404 || (status === 200 && j.rev === 0 && g.share.rev)) { if (j && j.rev === 0 && g.share.rev) { g.share.gone = true; } return; }
  if (status !== 200) throw new Error('pull ' + status);
  if (j.same || !j.rev) return;
  const R = await unpackJSON(await gsKey(g), j), before = g.expenses.map(e => e.id);
  const merged = gsMerge(g, R);
  merged.share.rev = j.rev; merged.share.gone = false;
  const remoteHash = fnv(gsStable({ v: 1, group: (() => { const c = JSON.parse(JSON.stringify(R.group)); c.members.sort((a, b) => (a.id < b.id ? -1 : 1)); c.expenses.sort((a, b) => (a.id < b.id ? -1 : 1)); return c; })(), tomb: R.tomb || {} }));
  GS.hash.set(g.id, remoteHash);
  const tmp = window.onSaved; window.onSaved = null; save(); window.onSaved = tmp;
  gsActivity(merged, before);
  syncFriends(); render();
  if (gsHash(merged) !== remoteHash) gsPush(merged);
}
async function gsPush(g) {
  if (!g.share || !NET.online || GS.busy[g.id]) return;
  GS.busy[g.id] = true;
  try {
    const aes = await gsKey(g);
    for (let attempt = 0; attempt < 4; attempt++) {
      const cur = S.groups.find(x => x.id === g.id); if (!cur) return;
      const sealed = await packJSON(aes, gsPayload(cur));
      const { status, j } = await gsApi(cur, 'PUT', { base: cur.share.rev || 0, ...sealed });
      if (status === 200) { cur.share.rev = j.rev; GS.hash.set(cur.id, gsHash(cur)); cur.share.seeded = true; break; }
      if (status === 409) { if (j && j.rev) { const R = await unpackJSON(aes, j); const m = gsMerge(cur, R); m.share.rev = j.rev; } else cur.share.rev = 0; continue; }
      if (status === 413) { say('This group is too big to share. Archive old expenses and try again.'); break; }
      throw new Error('push ' + status);
    }
    const tmp = window.onSaved; window.onSaved = null; save(); window.onSaved = tmp;
  } catch (e) { /* offline or server hiccup: the next change or poll retries */ } finally { GS.busy[g.id] = false; }
}
function gsDirty() { return S.groups.filter(g => g.share && !g.share.gone && GS.hash.get(g.id) !== gsHash(g)); }
function gsSoon() { clearTimeout(GS.timer); GS.timer = setTimeout(() => { gsDirty().forEach(gsPush); }, 1200); }
async function gsPollAll(quiet) {
  for (const g of S.groups.filter(x => x.share && !x.share.gone)) { try { await gsPull(g, quiet); } catch (e) { /* try again next time */ } }
  gsDirty().forEach(gsPush);
}
// remember which group each expense belongs to, so a deletion can be shared too
function gsRemember() { S.groups.forEach(g => g.expenses.forEach(e => GS.gk.set('e:' + e.id, g.id))); }
gsRemember();
{ const _bs = window.beforeSave;
  window.beforeSave = function () { const r = _bs ? _bs.apply(this, arguments) : undefined; try { Object.keys(S.tomb || {}).forEach(k => { if (k.startsWith('e:') && !S.tombG[k] && GS.gk.has(k)) S.tombG[k] = GS.gk.get(k); }); gsRemember(); } catch (e) { /* ignore */ } return r; }; }
{ const _os = window.onSaved; window.onSaved = function () { if (_os) _os.apply(this, arguments); gsSoon(); }; }
S.groups.forEach(g => { if (g.share) GS.hash.set(g.id, null); });
setInterval(() => { if (!document.hidden) gsPollAll(false); }, 20000);
window.addEventListener('focus', () => gsPollAll(false));
window.addEventListener('online', () => gsPollAll(false));
setTimeout(() => gsPollAll(true), 1500);

// ---------- invite ----------
const gsLink = g => { const blob = bytesToB64u(new TextEncoder().encode(JSON.stringify({ s: gsSrv(g), k: g.share.k, n: g.name, t: 'gshare', f: myName() || '' }))); return `${siteBase()}/join#${blob}`; };
async function gsStart(g) {
  if (!syncServer() && !claimServer()) { say('Set up Owestar sync first (Settings → Your account). Sharing a group uses the same server.'); return; }
  // Friends must see your real name, not "You".
  const own = g.members.find(m => m.id === me(g));
  if (own && /^you$/i.test(own.name)) {
    if (myName()) { own.name = myName(); own.upd = Date.now(); g.upd = Date.now(); save(); }
    else { GS.ask = g.id; modal = { kind: 'html', html: gsNameModal }; render(); setTimeout(() => document.getElementById('gs-me')?.focus(), 40); return; }
  }
  // Sample groups use fixed ids that every copy of the app shares, so give a shared group its own id first.
  if (!g.share && !/^[0-9a-z]{12,}$/.test(String(g.id).replace(/^g/, ''))) { const old = g.id; g.id = 'g' + uid(); (S.chats || []).forEach(c => { if (c.gid === old) c.gid = g.id; }); if (route && route.g === old) route.g = g.id; save(); }
  if (!g.share) { g.share = { k: bytesToB64u(crypto.getRandomValues(new Uint8Array(24))), s: (syncServer() || claimServer()).replace(/\/+$/, ''), rev: 0 }; save(); await gsPush(g); }
  GS.invite = g.id; modal = { kind: 'html', html: gsInviteModal }; render();
}
function gsNameModal() {
  return `<div class="modal"><div class="mpanel" style="max-width:420px" role="dialog" aria-label="Your name"><div class="mhd"><b class="grow">What should friends call you?</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div><div class="mbd">
    <div class="muted" style="margin-bottom:12px">People who join will see this name next to what you paid.</div>
    <input class="field" id="gs-me" placeholder="Your name" autocomplete="name" style="margin:0 0 12px"><button class="gbtn pro wide-btn" data-a="gsname">Continue</button></div></div></div>`;
}
function gsInviteModal() {
  const g = S.groups.find(x => x.id === GS.invite); if (!g || !g.share) return '';
  const link = gsLink(g); let qr = '';
  if (window.qrcode) { try { const q = qrcode(0, 'L'); q.addData(link); q.make(); qr = q.createSvgTag({ cellSize: 3, margin: 2, scalable: true }); } catch (e) { /* too long for a QR */ } }
  const n = g.members.length;
  return `<div class="modal"><div class="mpanel" style="max-width:440px" role="dialog" aria-label="Invite people to ${esc(g.name)}"><div class="mhd"><b class="grow">Invite people to ${esc(g.name)}</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div><div class="mbd">
    <div class="muted" style="margin-bottom:12px">Anyone with this link can see and add expenses in <b>${esc(g.name)}</b>. They don’t need an account, and everything stays end-to-end encrypted. Changes show up for everyone within seconds.</div>
    ${qr ? `<div class="lqr" style="margin:0 auto 12px;max-width:190px;background:#fff;border-radius:12px;padding:8px" role="img" aria-label="QR code for the invite link">${qr}</div>` : ''}
    <input class="field" readonly value="${esc(link)}" aria-label="Invite link" onclick="this.select()" id="gs-link">
    <div class="actions" style="justify-content:center;margin:12px 0 4px"><button class="gbtn pro" data-a="gscopy">${ms('content_copy')} Copy link</button>${navigator.share ? `<button class="gbtn" data-a="gsshare">${ms('ios_share')} Share…</button>` : ''}</div>
    <div class="faint" style="text-align:center;margin-top:8px">${n} ${n === 1 ? 'person' : 'people'} in this group</div>
    <div class="faint" style="text-align:center;margin-top:14px"><button class="lnk" data-a="gsstop">Stop sharing this group</button></div></div></div></div>`;
}
// ---------- join ----------
async function joinSharedGroup(d) {
  const have = S.groups.find(x => x.share && x.share.k === d.k);
  if (have) { go({ v: 'group', g: have.id }); say('You’re already in this group.'); return have; }
  const tmp = { share: { k: d.k, s: String(d.s || '').replace(/\/+$/, '') } };
  say('Opening the invite…');
  try {
    const { status, j } = await gsApi(tmp, 'GET', null, 0);
    if (status !== 200 || !j || !j.rev) { say('That invite isn’t valid any more. Ask for a new link.'); return null; }
    const R = await unpackJSON(await gsKey(tmp), j);
    GS.join = { d, R, rev: j.rev, name: '' }; modal = { kind: 'html', html: gsJoinModal }; render();
  } catch (e) { say(NET.online ? 'Couldn’t open that invite. Check the link and try again.' : 'You’re offline. Connect to the internet to join.'); }
  return null;
}
function gsJoinModal() {
  const J = GS.join; if (!J) return '';
  const g = J.R.group, mine = (typeof myName === 'function' ? myName() : '') || '';
  return `<div class="modal"><div class="mpanel" style="max-width:440px" role="dialog" aria-label="Join ${esc(g.name)}"><div class="mhd"><b class="grow">Join ${esc(g.name)}</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div><div class="mbd">
    <div class="muted" style="margin-bottom:12px">${J.d.f ? esc(J.d.f) + ' invited you. ' : ''}You’ll see everything in this group and your changes sync for everyone. Which one is you?</div>
    <div class="stack" style="gap:8px">${g.members.map(m => `<button class="pickrow" style="margin:0;width:100%;text-align:left" data-a="gsjoin" data-m="${esc(m.id)}">${av(m.name, 0, 36)}<div class="grow"><b>${esc(m.name)}</b></div>${ms('arrow_forward', 18)}</button>`).join('')}</div>
    <div class="ordiv"><span>or</span></div>
    <label class="flabel" for="gs-name">I’m not on the list</label>
    <input class="field" id="gs-name" placeholder="Your name" value="${esc(mine)}" autocomplete="name" style="margin:0 0 10px">
    <button class="gbtn pro wide-btn" data-a="gsjoin" data-m="">${ms('person_add')} Add me to the group</button></div></div></div>`;
}
async function gsJoinNow(memberId) {
  const J = GS.join; if (!J) return;
  const g = JSON.parse(JSON.stringify(J.R.group)); g.share = { k: J.d.k, s: J.d.s, rev: J.rev, seeded: true };
  let id = memberId;
  if (!id) {
    const nm = ((document.getElementById('gs-name') || {}).value || '').trim();
    if (!nm) { say('Type your name so everyone knows who you are.'); return; }
    id = 'm' + uid(); g.members.push({ id, name: nm, upd: Date.now() }); g.upd = Date.now();
    if (typeof myName === 'function' && !myName() && S.me) S.me.name = nm;
  }
  if (S.groups.some(x => x.id === g.id)) { modal = null; go({ v: 'group', g: g.id }); return; }
  Object.entries(J.R.tomb || {}).forEach(([k, t]) => { if (!(S.tomb[k] >= t)) { S.tomb[k] = t; if (!k.startsWith('g:') && !k.startsWith('m:')) S.tombG[k] = g.id; } });
  S.groups.unshift(g); S.mine[g.id] = id; GS.join = null; modal = null; gsRemember();
  save(); syncFriends(); go({ v: 'group', g: g.id }); say(`Joined ${g.name}`, null, { icon: 'group_add' });
  if (!memberId) gsPush(S.groups.find(x => x.id === g.id));
  else GS.hash.set(g.id, null);
}
{ const _ji = joinInvite;
  joinInvite = async function (text) { const d = parseInvite(text); if (d && d.t === 'gshare') return joinSharedGroup(d); return _ji.apply(this, arguments); }; }

// the web app can be opened straight from an invite link: .../app/#join=<invite>
function gsFromHash() { const h = location.hash || ''; if (/^#join=/.test(h)) { const v = h.slice(1); history.replaceState(null, '', location.pathname + location.search); setTimeout(() => joinInvite(v), 900); } }
gsFromHash(); window.addEventListener('hashchange', gsFromHash);

document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-a]'); if (!t) return; const a = t.dataset.a;
  if (a === 'ginvite') { e.stopPropagation(); const g = S.groups.find(x => x.id === (t.dataset.g || route.g)); if (g) gsStart(g); }
  else if (a === 'gsname') { e.stopPropagation(); const v = ((document.getElementById('gs-me') || {}).value || '').trim(); const g = S.groups.find(x => x.id === GS.ask); if (!v) { say('Type your name first.'); return; } S.me.name = v; S.me.upd = Date.now(); save(); modal = null; if (g) gsStart(g); }
  else if (a === 'gscopy') { e.stopPropagation(); const g = S.groups.find(x => x.id === GS.invite); if (g) copy(gsLink(g), 'Invite link copied'); }
  else if (a === 'gsshare') { e.stopPropagation(); const g = S.groups.find(x => x.id === GS.invite); if (g) navigator.share({ title: `Join ${g.name} on Owestar`, text: `Join ${g.name} on Owestar to split expenses together.`, url: gsLink(g) }).catch(() => {}); }
  else if (a === 'gsstop') { e.stopPropagation(); const g = S.groups.find(x => x.id === GS.invite); if (!g) return;
    gsApi(g, 'DELETE').catch(() => {}); delete g.share; delete S.mine[g.id]; GS.hash.delete(g.id); save(); modal = null; render(); say('Stopped sharing. Everyone keeps their own copy.'); }
  else if (a === 'gsjoin') { e.stopPropagation(); gsJoinNow(t.dataset.m || ''); }
}, true);
{ const _r = render; render = function () { const out = _r.apply(this, arguments); return out; }; }
// "Invite" button in the group's balance card
{ const _g = group; group = function () { const h = _g.apply(this, arguments); if (typeof h !== 'string') return h; return h.replace('data-a="remind">' + ms('notifications_active') + ' Remind</button></div>', 'data-a="remind">' + ms('notifications_active') + ' Remind</button><button class="gbtn sm grow" data-a="ginvite" data-g="' + (route.g || '') + '">' + ms('person_add') + ' Invite</button></div>'); }; }
