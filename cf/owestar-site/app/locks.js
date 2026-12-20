/* locks.js: Friends, your way, and Locks that need everyone's OK.
   - "Add friends" sheet: one person, a couple, or a whole group at once (typed, pasted, or picked from contacts).
   - Locks: two kinds, both need every person's yes before they start.
       Shared lock      two or more people agree that nothing in a group changes unless everyone says OK.
       Keep me honest   a friend holds the key to part of Owestar for you (or you hold theirs).
   - A lock is stored on the group (g.locks), so it travels with shared groups. Its state is worked out from the
     votes (approvals, declined, unlock), never stored, which makes merging two devices a plain union.
   - Locks work inside Owestar only. They don't control other apps on anyone's phone. */

const LK = { d: null, open: null, step: 0 };
const LK_WHAT = [['add', 'Add expenses', 'add'], ['edit', 'Edit expenses', 'edit'], ['delete', 'Delete expenses', 'delete'], ['pay', 'Record payments', 'payments']];
const LK_LEN = [['none', 'Until we unlock it'], ['1d', '1 day'], ['1w', '1 week'], ['1m', '1 month']];
const lkNow = () => Date.now();
const lkIsPreview = () => typeof PRO_PREVIEW !== 'undefined' && PRO_PREVIEW;
const lkClone = x => JSON.parse(JSON.stringify(x || []));
const lkG = id => S.groups.find(g => g.id === id);
const lkWho = (g, id) => id === me(g) ? 'You' : name(g, id);
const lkList = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const lkAllLocks = () => S.groups.flatMap(g => (g.locks || []).map(l => ({ g, l })));

function lkWhatText(l) {
  const w = l.what || [];
  if (w.length >= 4) return 'Everything';
  const v = ['add', 'edit', 'delete'].filter(k => w.includes(k)), parts = [];
  if (v.length) parts.push(lkList(v) + ' expenses');
  if (w.includes('pay')) parts.push(v.length ? 'payments' : 'recording payments');
  const t = lkList(parts); return t.charAt(0).toUpperCase() + t.slice(1);
}

// What a lock is right now, worked out from its votes.
function lkState(l) {
  if (l.cancelled) return 'cancelled';
  if (Object.keys(l.declined || {}).length) return 'declined';
  if (!l.parties.every(p => (l.approvals || {})[p])) return 'pending';
  if (l.ended) return 'ended';
  if (l.kind === 'keeper' ? (l.unlock || {})[l.keeper] : l.parties.every(p => (l.unlock || {})[p])) return 'ended';
  if (l.ends && lkNow() > l.ends) return 'ended';
  return 'active';
}
const lkLive = l => ['pending', 'active'].includes(lkState(l));

// ---------- enforcement ----------
function lkBlock(g, what) {
  if (!g || !g.locks || !g.locks.length) return null;
  const m = me(g);
  return g.locks.find(l => lkState(l) === 'active' && (l.what || []).includes(what) && (l.kind === 'keeper' ? l.target === m : l.parties.includes(m))) || null;
}
function lkGuard(g, what) {
  const l = lkBlock(g, what); if (!l) return true;
  if (typeof haptic === 'function') haptic('error');
  LK.open = { gid: g.id, id: l.id, blocked: true }; wowOpen(() => lkBlockedModal());
  return false;
}
function lkBlockedModal() {
  const g = lkG(LK.open.gid), l = g && (g.locks || []).find(x => x.id === LK.open.id); if (!l) return '';
  const others = l.parties.filter(p => p !== me(g)).map(p => name(g, p));
  const why = l.kind === 'keeper'
    ? `${esc(name(g, l.keeper))} is keeping this locked for you in ${esc(g.name)}. They have the key.`
    : `You and ${esc(lkList(others))} agreed to lock this in ${esc(g.name)}. It opens when everyone says OK.`;
  return wowModal('Locked', `${wowHead('lock', 'This is locked')}<div class="mbd" style="text-align:center">
    <div class="lk-big">${ms('lock', 30)}</div><b style="font-size:18px">${esc(lkWhatText(l))} is locked</b>
    <p class="muted" style="margin:8px 0 14px">${why}</p>${l.note ? `<div class="lk-note">“${esc(l.note)}”</div>` : ''}
    <div class="row" style="gap:8px;justify-content:center;flex-wrap:wrap"><button class="gbtn pro" data-l="unlockask" data-g="${g.id}" data-id="${l.id}">${ms('key', 18)} Ask to unlock</button><button class="gbtn" data-l="see">${ms('lock', 18)} See locks</button><button class="gbtn ghost" data-a="closemodal">Close</button></div></div>`, 400);
}

// guard the places where expenses and payments actually change
{
  const _openAdd = openAdd;
  openAdd = function (g, e, preset, from) { if (g && !lkGuard(g, e ? 'edit' : 'add')) return; return _openAdd.apply(this, arguments); };
  const _save = saveExpense;
  saveExpense = function () { const g = G(); if (g && !lkGuard(g, form && form.id ? 'edit' : 'add')) return; return _save.apply(this, arguments); };
  const _pay = recordPayment;
  recordPayment = function () {
    if (modal && modal.parts) for (const t of modal.parts) { const g = lkG(t.g); if (g && lkBlock(g, 'pay')) { modal = null; lkGuard(g, 'pay'); return; } }
    return _pay.apply(this, arguments);
  };
  if (typeof qxSave === 'function') {
    const _q = qxSave;
    qxSave = function () { try { const P = qxPlan(false); if (P && P.g && !lkGuard(P.g, 'add')) return; } catch (e) {} return _q.apply(this, arguments); };
  }
  // deleting rows and forms
  window.addEventListener('click', ev => {
    const t = ev.target.closest && ev.target.closest('[data-a="delex"],[data-a="delform"]'); if (!t) return;
    const g = G(); if (g && lkBlock(g, 'delete')) { ev.stopPropagation(); ev.preventDefault(); lkGuard(g, 'delete'); }
  }, true);
}

// ---------- the other person's answer arrives with the group ----------
function lkUnion(a, b) {
  const map = new Map();
  [...(a || []), ...(b || [])].forEach(l => {
    const o = map.get(l.id); if (!o) { map.set(l.id, lkClone([l])[0]); return; }
    ['approvals', 'declined', 'unlock'].forEach(k => { o[k] = { ...(l[k] || {}), ...(o[k] || {}) }; });
    ['ended', 'cancelled'].forEach(k => { if (l[k] || o[k]) o[k] = Math.max(l[k] || 0, o[k] || 0); });
  });
  return [...map.values()];
}
const lkForMe = g => (g.locks || []).filter(l => lkState(l) === 'pending' && l.parties.includes(me(g)) && !(l.approvals || {})[me(g)]).map(l => l.id);
const lkUnlockAsks = g => (g.locks || []).filter(l => lkState(l) === 'active' && (l.kind === 'keeper' ? l.keeper === me(g) && (l.unlock || {})[l.target] : l.parties.includes(me(g)) && !(l.unlock || {})[me(g)] && l.parties.some(p => p !== me(g) && (l.unlock || {})[p])));
{
  const _m = gsMerge;
  gsMerge = function (g, R) {
    const mine = lkClone(g.locks), hadAsk = new Set(lkForMe(g)), hadUn = new Set(lkUnlockAsks(g).map(l => l.id)), before = new Map(mine.map(l => [l.id, lkState(l)]));
    const merged = _m.apply(this, arguments);
    merged.locks = lkUnion(mine, R.group && R.group.locks);
    if (!merged.locks.length) delete merged.locks;
    try {
      lkForMe(merged).filter(id => !hadAsk.has(id)).forEach(id => {
        const l = merged.locks.find(x => x.id === id), who = name(merged, l.by);
        lkAlert(`${who} wants to lock ${lkWhatText(l).toLowerCase()} in ${merged.name}`, 'Open Friends to say yes or no.');
      });
      lkUnlockAsks(merged).filter(l => !hadUn.has(l.id)).forEach(l => lkAlert(`Someone asked to unlock ${lkWhatText(l).toLowerCase()} in ${merged.name}`, 'Open Friends to answer.'));
      merged.locks.forEach(l => { const was = before.get(l.id), now = lkState(l); if (was && was !== now && l.by === me(merged)) { if (now === 'active') lkAlert(`${merged.name}: your lock is on`, lkWhatText(l) + ' needs everyone’s OK now.'); else if (now === 'declined') lkAlert(`${merged.name}: lock not accepted`, 'Someone said no to your lock.'); } });
    } catch (e) {}
    return merged;
  };
}
function lkAlert(title, body) {
  if (!document.hidden) say(`${title}. ${body}`, null, { icon: 'lock', noUndo: true, ms: 5200 });
  else if (typeof notify === 'function') notify(title, body, { v: 'friends' }, 'lk-' + title);
}

// ---------- changes ----------
function lkTouch(g) {
  g.upd = lkNow(); save();
  if (g.share && typeof gsPush === 'function') { try { Promise.resolve(gsPush(g)).catch(() => {}); } catch (e) {} }
}
function lkFind(gid, id) { const g = lkG(gid), l = g && (g.locks || []).find(x => x.id === id); return [g, l]; }
function lkApprove(gid, id, asId, how) {
  const [g, l] = lkFind(gid, id); if (!l) return;
  (l.approvals = l.approvals || {})[asId] = lkNow(); if (how) (l.via = l.via || {})[asId] = how;
  lkTouch(g); render();
  if (lkState(l) === 'active') { if (typeof haptic === 'function') haptic('success'); say(`Lock is on: ${lkWhatText(l).toLowerCase()} in ${g.name}`, null, { icon: 'lock', noUndo: true }); }
}
function lkDecline(gid, id, asId) { const [g, l] = lkFind(gid, id); if (!l) return; (l.declined = l.declined || {})[asId] = lkNow(); lkTouch(g); render(); say('Lock declined. Nothing changes.', null, { icon: 'close', noUndo: true }); }
function lkCancel(gid, id) { const [g, l] = lkFind(gid, id); if (!l) return; l.cancelled = lkNow(); lkTouch(g); render(); say('Lock cancelled', null, { icon: 'close', noUndo: true }); }
function lkAskUnlock(gid, id, asId) {
  const [g, l] = lkFind(gid, id); if (!l) return;
  (l.unlock = l.unlock || {})[asId] = lkNow();
  if (l.kind === 'keeper' && asId === l.keeper) l.ended = lkNow();
  lkTouch(g); render();
  const st = lkState(l);
  if (st === 'ended') say('Unlocked', null, { icon: 'key', noUndo: true });
  else { say('Asked to unlock. It opens when everyone says OK.', null, { icon: 'key', noUndo: true }); lkSimulate(g, l, 'unlock'); }
}
// Preview only: the people in the preview answer for themselves after a moment, so you can see the whole flow.
function lkSimulate(g, l, what) {
  if (!lkIsPreview() || g.share) return;
  setTimeout(() => {
    const gg = lkG(g.id), ll = gg && (gg.locks || []).find(x => x.id === l.id); if (!ll) return;
    const meId = me(gg);
    if (what === 'unlock') {
      if (lkState(ll) !== 'active') return;
      ll.parties.filter(p => p !== meId).forEach(p => { (ll.unlock = ll.unlock || {})[p] = lkNow(); if (ll.kind === 'keeper' && p === ll.keeper) ll.ended = lkNow(); });
      lkTouch(gg); render(); say('Preview: they said OK, it’s unlocked', null, { icon: 'key', noUndo: true });
    } else {
      if (lkState(ll) !== 'pending') return;
      ll.parties.filter(p => p !== meId).forEach(p => { (ll.approvals = ll.approvals || {})[p] = lkNow(); (ll.via = ll.via || {})[p] = 'preview'; });
      lkTouch(gg); render(); say(`Preview: ${lkList(ll.parties.filter(p => p !== meId).map(p => name(gg, p)))} said yes. The lock is on.`, null, { icon: 'lock', noUndo: true });
    }
  }, 2600);
}

// ---------- adding friends ----------
const AF = { text: '', picked: [], group: false, gname: '', custom: false };
const afParse = s => String(s || '').split(/[\n,;]+|\s+&\s+|\s+and\s+/i).map(x => x.trim().replace(/\s+/g, ' ')).filter(Boolean).map(x => x.charAt(0).toUpperCase() + x.slice(1)).slice(0, 40);
const afAll = () => { const seen = new Set(); return [...afParse(AF.text), ...AF.picked.map(p => p.name)].filter(n => { const k = qxKey(n); if (seen.has(k)) return false; seen.add(k); return true; }); };
function afOpen() {
  Object.assign(AF, { text: '', picked: [], group: false, gname: '', custom: false });
  wowOpen(() => afModal());
  setTimeout(() => document.getElementById('af-text')?.focus(), 80);
}
function afModal() {
  const names = afAll(), fresh = names.filter(n => !friendByName(n)), known = names.length - fresh.length, canPick = !!(navigator.contacts && navigator.contacts.select);
  const gname = AF.custom ? AF.gname : (names.length === 1 ? 'You & ' + names[0] : names.length === 2 ? `You, ${names[0]} & ${names[1]}` : names.length ? `You & ${names.length} friends` : '');
  const n = names.length;
  return wowModal('Add friends', `${wowHead('person_add', 'Add friends')}<div class="mbd lkbody">
    <p class="muted" style="margin:0 0 10px">Add one person, a couple, or a whole group. They don’t need the app to be included.</p>
    <label class="lk-h" for="af-text">Names</label>
    <textarea class="field" id="af-text" rows="3" placeholder="Sam&#10;Priya, Jordan, Dana" data-lin="aftext" autocomplete="off">${esc(AF.text)}</textarea>
    <div class="faint" style="margin:4px 0 10px;font-size:13px">One per line, or separated by commas. Paste a list if you have one.</div>
    ${canPick ? `<button class="gbtn" data-l="contacts" style="margin-bottom:10px">${ms('group', 18)} Add from contacts</button>` : `<div class="lk-hint">${ms('group', 16)} <span>This browser can’t open your contacts. Paste or type names above. (Android Chrome adds an Add from contacts button.)</span></div>`}
    <div class="lk-chips" id="af-chips">${afChips(names)}</div>
    <div class="lk-sw ${AF.group ? 'on' : ''}" data-l="afgroup" role="switch" aria-checked="${AF.group}" tabindex="0"><span class="lk-ic">${ms('group_add', 20)}</span><span class="grow"><b>Also make a group with ${n > 1 ? 'them' : 'them'}</b><span class="faint" style="display:block;font-size:13px">${n > 1 ? 'Everyone in one group to split with' : 'A group for the two of you'}</span></span><i class="lk-tog"></i></div>
    ${AF.group ? `<label class="lk-h" for="af-gname">Group name</label><input class="field" id="af-gname" data-lin="afgname" value="${esc(gname)}" maxlength="40">` : ''}
    <div class="faint" style="font-size:13px;margin-top:8px">${known ? `${known} already ${known === 1 ? 'is' : 'are'} in your friends and won’t be added twice. ` : ''}<button class="lk-link" data-l="afone">Add one with email and payment details</button></div>
  </div><div class="mft"><button class="gbtn" data-a="closemodal">Cancel</button><button class="gbtn pro" data-l="afgo" ${n ? '' : 'disabled'} id="af-go">${n ? (AF.group ? `Add ${n} and make group` : `Add ${n} ${n === 1 ? 'friend' : 'friends'}`) : 'Add friends'}</button></div>`, 460);
}
const afChips = names => names.length ? names.map(n => `<span class="lk-chip on static">${av(n, 1)}<span>${esc(n)}</span>${friendByName(n) ? '<small>already a friend</small>' : ''}<button data-l="afrm" data-n="${esc(n)}" aria-label="Remove ${esc(n)}">${ms('close', 14)}</button></span>`).join('') : '<span class="faint" style="font-size:13px">People you add show up here.</span>';
function afLive() {
  const names = afAll(), c = document.getElementById('af-chips'); if (c) c.innerHTML = afChips(names);
  const b = document.getElementById('af-go'), n = names.length;
  if (b) { b.disabled = !n; b.textContent = n ? (AF.group ? `Add ${n} and make group` : `Add ${n} ${n === 1 ? 'friend' : 'friends'}`) : 'Add friends'; }
}
async function afContacts() {
  try {
    const r = await navigator.contacts.select(['name', 'email', 'tel'], { multiple: true });
    (r || []).forEach(c => { const nm = (c.name && c.name[0] || '').trim(); if (!nm) return; if (!AF.picked.some(p => qxKey(p.name) === qxKey(nm))) AF.picked.push({ name: nm, email: (c.email && c.email[0]) || '', phone: (c.tel && c.tel[0]) || '' }); });
    render();
  } catch (e) { /* closed the picker */ }
}
function afGo() {
  const names = afAll(); if (!names.length) return;
  const pick = n => AF.picked.find(p => qxKey(p.name) === qxKey(n)) || {};
  const addedIds = [];
  names.forEach(n => { if (!friendByName(n)) { const p = pick(n), f = { id: 'f_' + uid(), name: n, email: p.email || '', phone: p.phone || '', pay: {} }; S.friends.push(f); addedIds.push(f.id); } });
  let g = null;
  if (AF.group) {
    const code = (S.groups[0] && S.groups[0].code) || 'USD', title = (AF.custom && AF.gname.trim()) || (names.length === 1 ? 'You & ' + names[0] : names.length === 2 ? `You, ${names[0]} & ${names[1]}` : `You & ${names.length} friends`);
    g = { id: uid(), name: title, cur: (S.groups[0] && S.groups[0].cur) || (typeof CURRENCIES !== 'undefined' && CURRENCIES[code]) || '$', code, trip: null, icon: 1, color: 0, members: [{ id: uid(), name: 'You' }, ...names.map(n => ({ id: uid(), name: n }))], expenses: [] };
    S.groups.unshift(g);
  }
  save(); modal = null; render();
  if (typeof burst === 'function') try { burst(); } catch (e) {}
  say(g ? `${g.name} is ready` : `${names.length === 1 ? names[0] : names.length + ' friends'} added`, () => { if (g) S.groups = S.groups.filter(x => x.id !== g.id); S.friends = S.friends.filter(f => !addedIds.includes(f.id)); save(); render(); }, { icon: 'person_add' });
}

// ---------- New lock ----------
function lkNew(pre) {
  const friend = pre && pre.friend;
  LK.d = { kind: 'shared', dir: 'them', names: friend ? [friend] : [], gid: null, what: ['add', 'edit', 'delete', 'pay'], len: 'none', note: '' };
  wowOpen(() => lkNewModal());
}
const lkCands = names => !names.length ? [] : S.groups.filter(g => names.every(n => g.members.some(m => m.id !== me(g) && qxKey(m.name) === qxKey(n)))).sort((a, b) => a.members.length - b.members.length);
function lkValid(d) { return d.names.length >= 1 && d.what.length >= 1 && (d.kind === 'shared' || d.names.length === 1); }
function lkSummary(d) {
  if (!d.names.length) return 'Choose who it’s with.';
  const nm = lkList(d.names), what = lkWhatText({ what: d.what }).toLowerCase();
  if (d.kind === 'shared') return `${what.charAt(0).toUpperCase() + what.slice(1)} is locked for you and ${nm}. Nobody can change it unless everyone says OK. ${nm} gets a request first, and nothing starts until they accept.`;
  return d.dir === 'me' ? `${d.names[0]} holds the key to ${what} for you. It stays locked until ${d.names[0]} unlocks it. ${d.names[0]} has to accept first.` : `You hold the key to ${what} for ${d.names[0]}. It stays locked until you unlock it. ${d.names[0]} has to accept first.`;
}
function lkNewModal() {
  const d = LK.d, cands = lkCands(d.names), sel = d.gid && cands.some(g => g.id === d.gid) ? d.gid : (cands[0] && cands[0].id);
  const names = S.friends.map(f => f.name), multi = d.kind === 'shared';
  const kindCard = (k, ic, t, s) => `<button class="lk-kind ${d.kind === k ? 'on' : ''}" data-l="kind" data-k="${k}">${ms(ic, 22)}<b>${t}</b><span>${s}</span></button>`;
  return wowModal('New lock', `${wowHead('lock', 'New lock')}<div class="mbd lkbody">
    <div class="lk-kinds">${kindCard('shared', 'handshake', 'Shared lock', 'Two or more of you agree. Nothing changes unless everyone says OK.')}${kindCard('keeper', 'key', 'Keep me honest', 'One friend holds the key to part of Owestar.')}</div>
    ${d.kind === 'keeper' ? `<div class="lk-h">Who holds the key?</div><div class="lk-seg"><button class="${d.dir === 'them' ? 'on' : ''}" data-l="dir" data-k="them">I hold the key</button><button class="${d.dir === 'me' ? 'on' : ''}" data-l="dir" data-k="me">My friend holds it</button></div>` : ''}
    <div class="lk-h">${d.kind === 'keeper' ? (d.dir === 'me' ? 'Your friend' : 'Whose stuff gets locked') : 'Who is it with?'}</div>
    ${names.length ? `<div class="lk-chips">${names.map(n => `<button class="lk-chip ${d.names.some(x => qxKey(x) === qxKey(n)) ? 'on' : ''}" data-l="who" data-n="${esc(n)}">${av(n, 1)}<span>${esc(n)}</span></button>`).join('')}</div>` : ''}
    <button class="lk-link" data-l="newfriends">${ms('person_add', 15)} ${names.length ? 'Add someone new' : 'Add friends first'}</button>
    ${d.names.length ? `<div class="lk-h">Group</div>${cands.length > 1 ? `<div class="lk-chips">${cands.map(g => `<button class="lk-chip ${g.id === sel ? 'on' : ''}" data-l="grp" data-id="${g.id}"><span>${esc(g.name)}</span></button>`).join('')}</div>` : cands.length ? `<div class="muted">${esc(cands[0].name)}</div>` : `<div class="muted">We’ll make a group called “${esc(d.names.length === 1 ? 'You & ' + d.names[0] : 'You & ' + d.names.length + ' friends')}” for it.</div>`}` : ''}
    <div class="lk-h">What to lock</div>
    <div class="lk-chips">${LK_WHAT.map(([k, t, ic]) => `<button class="lk-chip ${d.what.includes(k) ? 'on' : ''}" data-l="what" data-k="${k}">${ms(ic, 16)}<span>${t}</span></button>`).join('')}</div>
    <div class="lk-h">For how long</div>
    <div class="lk-chips">${LK_LEN.map(([k, t]) => `<button class="lk-chip ${d.len === k ? 'on' : ''}" data-l="len" data-k="${k}"><span>${t}</span></button>`).join('')}</div>
    <div class="lk-h"><label for="lk-note">Why? <span class="faint">(optional)</span></label></div>
    <input class="field" id="lk-note" data-lin="lknote" value="${esc(d.note)}" maxlength="80" placeholder="Rent money is for rent">
    <div class="lk-sum">${ms('shield', 18)}<span id="lk-sum">${esc(lkSummary(d))}</span></div>
  </div><div class="mft"><button class="gbtn" data-a="closemodal">Cancel</button><button class="gbtn pro" data-l="send" ${lkValid(d) ? '' : 'disabled'}>Send request</button></div>`, 480);
}
function lkSend() {
  const d = LK.d; if (!lkValid(d)) return;
  const cands = lkCands(d.names); let g = (d.gid && cands.find(x => x.id === d.gid)) || cands[0];
  if (!g) g = qxGroupFor(d.names, true);
  const meId = me(g), ids = d.names.map(n => g.members.find(m => m.id !== meId && qxKey(m.name) === qxKey(n)).id);
  const ends = ({ '1d': 864e5, '1w': 6048e5, '1m': 2592e6 })[d.len] ? lkNow() + ({ '1d': 864e5, '1w': 6048e5, '1m': 2592e6 })[d.len] : 0;
  const l = { id: uid(), kind: d.kind, what: [...d.what], by: meId, parties: [meId, ...ids], approvals: { [meId]: lkNow() }, created: lkNow(), ends, note: d.note.trim() };
  if (d.kind === 'keeper') { l.target = d.dir === 'me' ? meId : ids[0]; l.keeper = d.dir === 'me' ? ids[0] : meId; }
  (g.locks = g.locks || []).push(l); lkTouch(g); modal = null; LK.d = null;
  if (typeof haptic === 'function') haptic('success');
  go({ v: 'friends' }); lkSimulate(g, l, 'approve');
  setTimeout(() => { LK.open = { gid: g.id, id: l.id }; wowOpen(() => lkDetailModal()); }, 260);
}

// ---------- lock detail ----------
const lkStateLabel = { pending: ['Waiting', 'schedule'], active: ['On', 'lock'], ended: ['Ended', 'key'], declined: ['Not accepted', 'close'], cancelled: ['Cancelled', 'close'] };
function lkEndsText(l) { return l.ends ? `Ends ${sdate(l.ends)}` : 'Until you unlock it'; }
function lkDetailModal() {
  const [g, l] = lkFind(LK.open.gid, LK.open.id); if (!l) return '';
  const st = lkState(l), meId = me(g), mineParty = l.parties.includes(meId), s = lkStateLabel[st];
  const share = !!g.share, waiting = l.parties.filter(p => !(l.approvals || {})[p]);
  const people = l.parties.map(p => {
    const ok = (l.approvals || {})[p], no = (l.declined || {})[p], role = l.kind === 'keeper' ? (p === l.keeper ? 'Holds the key' : 'Locked') : 'In the lock';
    const via = (l.via || {})[p]; const stText = no ? 'Said no' : ok ? (via === 'phone' ? 'Said yes on this phone' : via === 'preview' ? 'Said yes (preview)' : 'Said yes') : 'Hasn’t answered';
    return `<div class="lk-p ${ok ? 'ok' : no ? 'no' : ''}">${av(name(g, p), 1)}<div class="grow"><b>${esc(lkWho(g, p))}</b><div class="faint" style="font-size:13px">${role}</div></div><span class="lk-ps">${ok ? ms('check', 14) : no ? ms('close', 14) : ms('schedule', 14)} ${stText}</span></div>`;
  }).join('');
  const act = [];
  const asks = l.kind === 'keeper' ? l.target && (l.unlock || {})[l.target] && st === 'active' : null;
  if (st === 'pending') {
    if (mineParty && !(l.approvals || {})[meId]) act.push(`<button class="gbtn pro" data-l="yes" data-g="${g.id}" data-id="${l.id}" data-as="${meId}">${ms('check', 18)} Accept</button><button class="gbtn" data-l="no" data-g="${g.id}" data-id="${l.id}" data-as="${meId}">Decline</button>`);
    else {
      waiting.filter(p => p !== meId).forEach(p => act.push(`<button class="gbtn" data-l="hand" data-g="${g.id}" data-id="${l.id}" data-as="${p}">${ms('handshake', 18)} ${esc(name(g, p))} is here: answer on this phone</button>`));
      if (!share) act.push(`<button class="gbtn pro" data-l="share" data-g="${g.id}">${ms('link', 18)} Share the group so ${esc(name(g, waiting.find(p => p !== meId) || waiting[0]))} can answer</button>`);
      if (l.by === meId) act.push(`<button class="gbtn ghost" data-l="cancel" data-g="${g.id}" data-id="${l.id}">Cancel request</button>`);
    }
  } else if (st === 'active') {
    if (l.kind === 'keeper' && l.keeper === meId) act.push(`<button class="gbtn pro" data-l="unlockask" data-g="${g.id}" data-id="${l.id}">${ms('key', 18)} ${asks ? 'Approve and unlock' : 'Unlock now'}</button>`);
    else if (!(l.unlock || {})[meId] && mineParty) act.push(`<button class="gbtn pro" data-l="unlockask" data-g="${g.id}" data-id="${l.id}">${ms('key', 18)} ${l.parties.some(p => p !== meId && (l.unlock || {})[p]) ? 'Approve unlock' : 'Ask to unlock'}</button>`);
    else if ((l.unlock || {})[meId]) act.push(`<div class="lk-hint">${ms('schedule', 16)} <span>You asked to unlock. It opens when ${l.kind === 'keeper' ? esc(name(g, l.keeper)) : 'everyone'} says OK.</span></div>`);
    l.parties.filter(p => p !== meId && !(l.unlock || {})[p]).forEach(p => { if (!share) act.push(`<button class="gbtn" data-l="handunlock" data-g="${g.id}" data-id="${l.id}" data-as="${p}">${ms('handshake', 18)} ${esc(name(g, p))} is here: unlock on this phone</button>`); });
  }
  return wowModal('Lock', `${wowHead(st === 'active' ? 'lock' : 'key', lkWhatText(l))}<div class="mbd lkbody">
    <div class="lk-top"><span class="lk-state ${st}">${ms(s[1], 15)} ${s[0]}</span><span class="muted">${esc(g.name)}</span></div>
    <div class="lk-h">${l.kind === 'keeper' ? 'Keep me honest' : 'Shared lock'}</div>
    <div class="muted" style="margin-bottom:6px">${esc(lkWhatText(l))}. ${lkEndsText(l)}.</div>${l.note ? `<div class="lk-note">“${esc(l.note)}”</div>` : ''}
    <div class="lk-people">${people}</div>
    ${st === 'pending' && !share ? `<div class="lk-hint" style="margin-top:10px">${ms('link', 16)} <span>This group lives on this device. Share it so others answer on their own phone, or hand them this phone if they’re with you.</span></div>` : ''}
    ${st === 'pending' && lkIsPreview() && !share ? `<div class="lk-hint" style="margin-top:6px">${ms('schedule', 16)} <span>Preview: the others answer for themselves in a moment.</span></div>` : ''}
    <div class="lk-acts">${act.join('')}</div>
    <div class="faint" style="font-size:12.5px;margin-top:12px">Locks work inside Owestar. They don’t lock other apps on anyone’s phone.</div>
  </div><div class="mft"><button class="gbtn" data-a="closemodal">Close</button></div>`, 460);
}
function lkHandModal() {
  const h = LK.hand, [g, l] = lkFind(h.gid, h.id); if (!l) return '';
  const who = name(g, h.as), by = name(g, l.by), what = lkWhatText(l).toLowerCase(), unl = h.unlock;
  const t = unl ? `${esc(who)}, ${esc(by)} would like to unlock ${esc(what)} in ${esc(g.name)}.` : l.kind === 'keeper' ? (l.keeper === h.as ? `${esc(who)}, ${esc(by)} asks you to hold the key to ${esc(what)} for them in ${esc(g.name)}.` : `${esc(who)}, ${esc(by)} would like to hold the key to your ${esc(what)} in ${esc(g.name)}.`) : `${esc(who)}, ${esc(by)} asks to lock ${esc(what)} in ${esc(g.name)} with you. Nothing there changes unless everyone says OK.`;
  return wowModal('Hand over', `${wowHead('handshake', 'Pass the phone to ' + who)}<div class="mbd" style="text-align:center"><div class="lk-big">${av(who, 0, 56)}</div><p style="font-size:17px;margin:12px 0 4px"><b>${t}</b></p><p class="faint" style="margin:0 0 16px">Only ${esc(who)} should answer.${l.note ? ` Their note: “${esc(l.note)}”` : ''}</p>
    <div class="row" style="gap:8px;justify-content:center;flex-wrap:wrap"><button class="gbtn pro" data-l="handyes">${ms('check', 18)} ${unl ? 'Yes, unlock' : 'Yes, I agree'}</button><button class="gbtn" data-l="handno">${unl ? 'Not now' : 'No'}</button></div></div>`, 420);
}

// ---------- the Locks card (right column of Friends) ----------
function lkRow({ g, l }) {
  const st = lkState(l), s = lkStateLabel[st], who = l.parties.filter(p => p !== me(g)).map(p => name(g, p));
  const sub = l.kind === 'keeper' ? (l.target === me(g) ? `${name(g, l.keeper)} holds the key` : `You hold the key for ${name(g, l.target)}`) : `You and ${lkList(who)}`;
  return `<div class="lrow tap lk-row ${st}" data-l="open" data-g="${g.id}" data-id="${l.id}" tabindex="0" role="button"><span class="lk-ico ${st}">${ms(st === 'active' ? 'lock' : st === 'pending' ? 'schedule' : 'key', 20)}</span><div class="grow"><div class="t ell">${esc(lkWhatText(l))}</div><div class="s ell">${esc(g.name)} · ${esc(sub)}</div></div><span class="lk-state ${st}">${s[0]}</span></div>`;
}
function lkCardHTML() {
  const all = lkAllLocks(), live = all.filter(x => lkLive(x.l)).sort((a, b) => b.l.created - a.l.created), past = all.filter(x => !lkLive(x.l) && lkNow() - Math.max(x.l.ended || 0, x.l.cancelled || 0, Math.max(0, ...Object.values(x.l.declined || {})), x.l.created) < 6048e5).sort((a, b) => b.l.created - a.l.created).slice(0, 3);
  const reqs = []; S.groups.forEach(g => { lkForMe(g).forEach(id => reqs.push([g, g.locks.find(l => l.id === id)])); lkUnlockAsks(g).forEach(l => reqs.push([g, l, 'unlock'])); });
  const reqHTML = reqs.length ? `<div class="lk-reqs">${reqs.map(([g, l, k]) => `<div class="lk-req"><div class="row" style="gap:10px;align-items:flex-start">${av(name(g, l.by), 1)}<div class="grow"><b>${k === 'unlock' ? 'Unlock request' : `${esc(name(g, l.by))} wants to lock this`}</b><div class="muted" style="font-size:14px">${esc(lkWhatText(l))} in ${esc(g.name)}${k === 'unlock' ? '' : l.kind === 'keeper' ? (l.keeper === me(g) ? ' · you’d hold the key' : ' · they’d hold the key') : ''}</div>${l.note ? `<div class="faint" style="font-size:13px">“${esc(l.note)}”</div>` : ''}</div></div>
      <div class="row" style="gap:8px;margin-top:10px">${k === 'unlock' ? `<button class="gbtn pro sm" data-l="unlockask" data-g="${g.id}" data-id="${l.id}">Approve unlock</button><button class="gbtn sm" data-l="open" data-g="${g.id}" data-id="${l.id}">Details</button>` : `<button class="gbtn pro sm" data-l="yes" data-g="${g.id}" data-id="${l.id}" data-as="${me(g)}">Accept</button><button class="gbtn sm" data-l="no" data-g="${g.id}" data-id="${l.id}" data-as="${me(g)}">Decline</button><button class="gbtn ghost sm" data-l="open" data-g="${g.id}" data-id="${l.id}">Details</button>`}</div></div>`).join('')}</div>` : '';
  const head = `<div class="chead"><h4>Locks</h4><button class="gbtn pro sm" data-l="new">${ms('add', 16)} New lock</button></div>`;
  const intro = !live.length && !past.length ? `<div class="lk-empty"><div class="lk-big">${ms('lock', 28)}</div><b>Lock things together</b><p class="muted">Agree with a friend to lock adding expenses, edits or payments in a group. Nothing changes unless everyone says OK. Or ask a friend to hold the key for you.</p><button class="gbtn pro" data-l="new">${ms('lock', 18)} Make a lock</button></div>` : '';
  return `<div class="card lk-card" id="lk-card">${head}${reqHTML}${live.length ? `<div class="lk-list">${live.map(lkRow).join('')}</div>` : ''}${intro}${past.length ? `<div class="lk-h" style="margin-top:14px">Recently ended</div><div class="lk-list">${past.map(lkRow).join('')}</div>` : ''}</div>`;
}
const lkPendingCount = () => S.groups.reduce((n, g) => n + lkForMe(g).length + lkUnlockAsks(g).length, 0);

// Friends screen: the original on the left, Locks on the right (stacked on phones)
{
  const _f = friendsScreen;
  friendsScreen = function () {
    let h = _f.apply(this, arguments);
    h = h.replace(/data-a="addfriend"/g, 'data-l="addfriends"').replace(/Add friend(?=<\/button>)/g, 'Add friends');
    const m = h.match(/^([\s\S]*?<div class="body"><div class="content">)([\s\S]*)(<\/div><\/div>[\s\S]*)$/);
    if (!m) return h;
    const n = lkPendingCount(), live = lkAllLocks().filter(x => lkState(x.l) === 'active').length;
    const top = `<div class="lk-quick"><button class="gbtn pro" data-l="addfriends">${ms('person_add', 18)} Add friends</button><button class="gbtn lk-jump" data-l="jump">${ms('lock', 18)} Locks${n ? `<b class="lk-badge">${n}</b>` : live ? `<small>${live} on</small>` : ''}</button></div>`;
    let inner = m[2].replace(/(<h1 class="large">[^<]*<\/h1>)/, '$1' + top);
    return m[1] + `<div class="dash"><div class="col">${inner}</div><div class="col aside">${lkCardHTML()}</div></div>` + m[3];
  };
}
// a small strip on a group that has live locks
{
  const _g = group;
  group = function () {
    let h = _g.apply(this, arguments); const g = G(); if (!g || !g.locks) return h;
    const live = g.locks.filter(l => lkState(l) === 'active'); if (!live.length) return h;
    const strip = `<button class="lk-strip" data-l="see">${ms('lock', 16)}<span>${live.length === 1 ? esc(lkWhatText(live[0])) + ' is locked' : live.length + ' locks on'} in this group</span><small>Manage</small></button>`;
    return h.replace(/(<div class="content[^"]*">)/, '$1' + strip);
  };
}

// ---------- events ----------
window.addEventListener('input', ev => {
  const t = ev.target; if (!t.dataset || !t.dataset.lin) return;
  if (t.dataset.lin === 'aftext') { AF.text = t.value; afLive(); }
  else if (t.dataset.lin === 'afgname') { AF.gname = t.value; AF.custom = true; }
  else if (t.dataset.lin === 'lknote') { LK.d.note = t.value; }
}, true);
function lkRedraw() { const b = document.querySelector('.lkbody'), y = b ? b.scrollTop : 0; render(); const n = document.querySelector('.lkbody'); if (n) n.scrollTop = y; }
window.addEventListener('click', ev => {
  const t = ev.target.closest && ev.target.closest('[data-l]'); if (!t) return;
  ev.stopPropagation(); ev.preventDefault();
  const a = t.dataset.l, d = LK.d, id = t.dataset.id, gid = t.dataset.g;
  if (a === 'addfriends') afOpen();
  else if (a === 'afone') { modal = null; if (typeof openFriendForm === 'function') openFriendForm(null); }
  else if (a === 'afgroup') { AF.group = !AF.group; lkRedraw(); }
  else if (a === 'afrm') { const n = t.dataset.n; AF.picked = AF.picked.filter(p => qxKey(p.name) !== qxKey(n)); AF.text = afParse(AF.text).filter(x => qxKey(x) !== qxKey(n)).join('\n'); lkRedraw(); }
  else if (a === 'contacts') afContacts();
  else if (a === 'afgo') afGo();
  else if (a === 'new') lkNew();
  else if (a === 'newfriends') { modal = null; LK.d = null; afOpen(); }
  else if (a === 'kind') { d.kind = t.dataset.k; if (d.kind === 'keeper' && d.names.length > 1) d.names = d.names.slice(0, 1); d.gid = null; lkRedraw(); }
  else if (a === 'dir') { d.dir = t.dataset.k; lkRedraw(); }
  else if (a === 'who') { const n = t.dataset.n, on = d.names.some(x => qxKey(x) === qxKey(n)); d.names = d.kind === 'keeper' ? (on ? [] : [n]) : on ? d.names.filter(x => qxKey(x) !== qxKey(n)) : [...d.names, n]; d.gid = null; lkRedraw(); }
  else if (a === 'grp') { d.gid = id; lkRedraw(); }
  else if (a === 'what') { const k = t.dataset.k; d.what = d.what.includes(k) ? d.what.filter(x => x !== k) : [...d.what, k]; lkRedraw(); }
  else if (a === 'len') { d.len = t.dataset.k; lkRedraw(); }
  else if (a === 'send') lkSend();
  else if (a === 'open') { LK.open = { gid, id }; wowOpen(() => lkDetailModal()); }
  else if (a === 'yes') { lkApprove(gid, id, t.dataset.as); if (LK.open) LK.open = { gid, id }; }
  else if (a === 'no') { lkDecline(gid, id, t.dataset.as); }
  else if (a === 'cancel') { lkCancel(gid, id); modal = null; render(); }
  else if (a === 'unlockask') { const g = lkG(gid), l = g && (g.locks || []).find(x => x.id === id); if (l) { if (modal) modal = null; lkAskUnlock(gid, id, me(g)); } }
  else if (a === 'hand' || a === 'handunlock') { LK.hand = { gid, id, as: t.dataset.as, unlock: a === 'handunlock' }; wowOpen(() => lkHandModal()); }
  else if (a === 'handyes') { const h = LK.hand; modal = null; if (h.unlock) { const [g, l] = lkFind(h.gid, h.id); (l.unlock = l.unlock || {})[h.as] = lkNow(); if (l.kind === 'keeper' && h.as === l.keeper) l.ended = lkNow(); lkTouch(g); render(); say(lkState(l) === 'ended' ? 'Unlocked' : 'Thanks. Waiting for the others.', null, { icon: 'key', noUndo: true }); } else lkApprove(h.gid, h.id, h.as, 'phone'); }
  else if (a === 'handno') { const h = LK.hand; modal = null; if (h.unlock) { render(); } else lkDecline(h.gid, h.id, h.as); }
  else if (a === 'share') { const g = lkG(gid); modal = null; render(); if (g && typeof gsStart === 'function') gsStart(g); }
  else if (a === 'see') { modal = null; go({ v: 'friends' }); }
  else if (a === 'jump') { const c = document.getElementById('lk-card'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}, true);

window.lkOpenNew = lkNew; window.afOpen = afOpen;

document.head.insertAdjacentHTML('beforeend', `<style id="locks-css">
.lk-quick{display:flex;gap:10px;margin:2px 0 18px;flex-wrap:wrap}.lk-quick .gbtn{min-height:44px}
.lk-jump{position:relative}.lk-jump small{font-size:12px;font-weight:600;color:var(--t3)}
.lk-badge{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 6px;border-radius:99px;background:var(--p);color:#fff;font-size:12px;margin-left:6px}
@container (min-width:800px){.lk-quick{display:none}}
.lk-card{padding-bottom:6px}.lk-card .chead{margin-bottom:6px;align-items:center}.lk-card .chead h4{font-size:18px;letter-spacing:-.01em;color:var(--t1);text-transform:none}
.lk-list .lk-row{padding-left:0;padding-right:0}.lk-row.ended,.lk-row.declined,.lk-row.cancelled{opacity:.7}
.lk-ico{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:var(--p-soft);color:var(--p-ink,var(--p));flex:none}
.lk-ico.active{background:var(--p);color:#fff}.lk-ico.pending{background:color-mix(in srgb,#B4471B 14%,transparent);color:#B4471B}
.lk-state{display:inline-flex;align-items:center;gap:4px;padding:4px 9px;border-radius:99px;font-size:12.5px;font-weight:700;white-space:nowrap;background:var(--s3);color:var(--t2)}
.lk-state.active{background:var(--p-soft);color:var(--p-ink,var(--p))}.lk-state.pending{background:color-mix(in srgb,#B4471B 14%,transparent);color:#B4471B}
.lk-reqs{display:flex;flex-direction:column;gap:10px;margin:8px 0 12px}
.lk-req{padding:12px;border-radius:14px;background:var(--p-soft);border:1px solid color-mix(in srgb,var(--p) 25%,transparent)}
.lk-empty{text-align:center;padding:14px 6px 12px}.lk-empty p{margin:6px 0 14px}
.lk-big{width:64px;height:64px;margin:0 auto 10px;border-radius:20px;display:grid;place-items:center;background:var(--p-soft);color:var(--p-ink,var(--p))}
.lk-h{font-weight:700;font-size:14px;margin:16px 0 8px;color:var(--t1)}.lk-h label{font-weight:700}
.lkbody{max-height:min(68vh,640px);overflow:auto;-webkit-overflow-scrolling:touch}
.lk-kinds{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.lk-kind{display:flex;flex-direction:column;gap:4px;align-items:flex-start;text-align:left;padding:12px;border-radius:14px;border:1.5px solid var(--line);background:var(--s1);color:var(--t1);cursor:pointer;font:inherit;font-size:15px}
.lk-kind span{font-size:13px;color:var(--t3);font-weight:400;line-height:1.3}.lk-kind .ms{color:var(--p-ink,var(--p))}
.lk-kind.on{border-color:var(--p);background:var(--p-soft);box-shadow:0 0 0 3px color-mix(in srgb,var(--p) 18%,transparent)}
.lk-seg{display:flex;padding:3px;border-radius:12px;background:var(--s3)}.lk-seg button{flex:1;border:0;background:none;padding:9px 8px;border-radius:9px;font:inherit;font-size:14px;font-weight:600;color:var(--t2);cursor:pointer}.lk-seg button.on{background:var(--s1);color:var(--t1);box-shadow:0 1px 3px rgba(0,0,0,.14)}
.lk-chips{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px}
.lk-chip{display:inline-flex;align-items:center;gap:7px;padding:7px 12px 7px 8px;border-radius:99px;border:1.5px solid var(--line);background:var(--s1);color:var(--t1);font:inherit;font-size:14px;font-weight:600;cursor:pointer;min-height:40px}
.lk-chip:not(:has(.av)){padding-left:12px}.lk-chip .av{width:24px;height:24px;font-size:11px}
.lk-chip.on{border-color:var(--p);background:var(--p-soft);color:var(--p-ink,var(--p))}.lk-chip small{font-weight:500;color:var(--t3);font-size:12px}
.lk-chip.static{cursor:default}.lk-chip button{border:0;background:none;color:inherit;display:grid;place-items:center;padding:2px;cursor:pointer;border-radius:50%}
.lk-link{border:0;background:none;color:var(--p-ink,var(--p));font:inherit;font-size:14px;font-weight:600;cursor:pointer;padding:6px 0;display:inline-flex;align-items:center;gap:4px}
.lk-sum,.lk-hint,.lk-note{display:flex;gap:10px;align-items:flex-start;padding:11px 12px;border-radius:12px;background:var(--s3);font-size:14px;line-height:1.4;color:var(--t2)}
.lk-sum{margin-top:16px;background:var(--p-soft);color:var(--t1)}.lk-sum .ms{color:var(--p-ink,var(--p));flex:none;margin-top:1px}
.lk-note{font-style:italic;margin-bottom:6px}
.lk-sw{display:flex;gap:12px;align-items:center;padding:12px;margin:10px 0;border:1.5px solid var(--line);border-radius:14px;cursor:pointer;background:var(--s1)}
.lk-sw.on{border-color:var(--p);background:var(--p-soft)}.lk-ic{width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:var(--p-soft);color:var(--p-ink,var(--p));flex:none}
.lk-tog{width:44px;height:26px;border-radius:99px;background:var(--s3);position:relative;flex:none;transition:background .2s}.lk-tog:after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:transform .25s var(--spring,cubic-bezier(.22,1.28,.36,1))}
.lk-sw.on .lk-tog{background:var(--p)}.lk-sw.on .lk-tog:after{transform:translateX(18px)}
.lk-top{display:flex;justify-content:space-between;align-items:center;gap:8px}
.lk-people{display:flex;flex-direction:column;margin-top:8px}
.lk-p{display:flex;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)}.lk-p:last-child{border:0}
.lk-ps{display:inline-flex;gap:4px;align-items:center;font-size:13px;color:var(--t3);font-weight:600;text-align:right}.lk-p.ok .lk-ps{color:#16794A}.lk-p.no .lk-ps{color:#B4471B}
.lk-acts{display:flex;flex-direction:column;gap:8px;margin-top:14px}.lk-acts .gbtn{width:100%;min-height:44px;justify-content:center}
.lk-strip{display:flex;align-items:center;gap:8px;width:100%;margin:0 0 14px;padding:10px 12px;border-radius:12px;border:1px solid color-mix(in srgb,var(--p) 30%,transparent);background:var(--p-soft);color:var(--p-ink,var(--p));font:inherit;font-size:14px;font-weight:600;cursor:pointer;text-align:left}.lk-strip span{flex:1}.lk-strip small{font-weight:600;opacity:.8}
@media (max-width:560px){.lk-kinds{grid-template-columns:1fr}.lkbody{max-height:54vh}}
@media (prefers-reduced-motion:reduce){.lk-tog:after{transition:none}}
</style>`);
