/* Quick add: add an expense in seconds, no group needed.
   Amount, what it was, who it's with, who paid. Owestar finds (or quietly makes) the right group. */
const QX = { amount: '', desc: '', sel: [], mode: 'split', payer: 'me', cat: 'general', picked: false, adding: false, newName: '', err: '' };
const qxKey = s => String(s).trim().toLowerCase();
const qxNice = s => String(s).trim().replace(/\s+/g, ' ').replace(/(^|\s)\S/g, c => c.toUpperCase());

function qxFriends() {
  // most recently used people first, then everyone else
  const seen = new Map();
  S.groups.forEach(g => g.expenses.slice(-30).forEach(e => { Object.keys(e.payers || {}).concat(Object.keys(e.values || {})).forEach(id => { const m = g.members.find(x => x.id === id); if (m && id !== me(g)) seen.set(qxKey(m.name), (seen.get(qxKey(m.name)) || 0) + 1); }); }));
  const all = (S.friends || []).map(f => f.name);
  S.groups.forEach(g => g.members.forEach(m => { if (m.id !== me(g) && !all.some(n => qxKey(n) === qxKey(m.name))) all.push(m.name); }));
  return all.sort((a, b) => (seen.get(qxKey(b)) || 0) - (seen.get(qxKey(a)) || 0));
}
function qxRecents() {
  const out = [], seen = new Set();
  S.groups.forEach(g => g.expenses.forEach(e => { if (!e.settle && e.desc && e.desc !== 'Payment') out.push({ d: e.desc, c: e.cat, t: e.date || 0, a: e.amount, g: g.id }); }));
  out.sort((a, b) => b.t - a.t);
  return out.filter(r => { const k = qxKey(r.d); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6);
}
// the group an expense with these people belongs in: the smallest one that has all of them, or a new one
function qxGroupFor(names, create) {
  const ks = names.map(qxKey);
  const has = g => ks.every(k => g.members.some(m => m.id !== me(g) && qxKey(m.name) === k));
  const mine = S.groups.filter(has).sort((a, b) => a.members.length - b.members.length)[0];
  if (mine || !create) return mine || null;
  const nice = names.map(qxNice), code = (S.groups[0] && S.groups[0].code) || 'USD';
  const title = nice.length === 1 ? 'You & ' + nice[0] : nice.length === 2 ? `You, ${nice[0]} & ${nice[1]}` : `You & ${nice.length} friends`;
  const ng = { id: uid(), name: title, cur: (S.groups[0] && S.groups[0].cur) || CURRENCIES[code] || '$', code, trip: null, icon: 1, color: 0, members: [{ id: uid(), name: 'You' }, ...nice.map(n => ({ id: uid(), name: n }))], expenses: [] };
  S.groups.unshift(ng); if (typeof syncFriends === 'function') syncFriends(); save(); return ng;
}
// who is in this expense, resolved against a real group (or a pretend one when it doesn't exist yet)
function qxPlan(create) {
  const grp = QX.sel.find(s => s.k === 'g'), people = QX.sel.filter(s => s.k === 'p').map(s => s.v);
  let g = null, names = [];
  if (grp) g = S.groups.find(x => x.id === grp.v) || null;
  else if (people.length) { g = qxGroupFor(people, create); names = people; }
  const members = g ? (grp ? g.members : [g.members[0], ...people.map(n => g.members.find(m => m.id !== me(g) && qxKey(m.name) === qxKey(n))).filter(Boolean)])
    : [{ id: 'you', name: 'You' }, ...names.map((n, i) => ({ id: 'n' + i, name: qxNice(n) }))];
  const youId = g ? me(g) : 'you';
  const payId = members.some(m => m.id === QX.payer) ? QX.payer : youId;
  return { g, members, youId, payId, ready: !!(grp || people.length) };
}
function qxAmount() { let c = calcCents(QX.amount); if (c == null) c = parseMoney(QX.amount); return c != null && c > 0 ? c : 0; }
function qxShares(P) {
  const who = QX.mode === 'covered' ? P.members.filter(m => m.id !== P.payId) : P.members;
  return who.length ? who : P.members;
}
function qxSentence(P, amt, cur) {
  if (!P.ready) return 'Pick who it’s with.';
  if (!amt) return 'Type an amount to see who owes what.';
  const who = qxShares(P), each = Math.round(amt / who.length), nm = m => (m.id === P.youId ? 'You' : m.name), payer = P.members.find(m => m.id === P.payId);
  const owers = who.filter(m => m.id !== P.payId);
  if (!owers.length) return 'That one is just yours. Nobody owes anything.';
  if (P.payId === P.youId) return owers.length === 1 ? `${owers[0].name} owes you ${formatMoney(each, cur)}.` : `${owers.map(m => m.name).join(' & ')} owe you ${formatMoney(each, cur)} each.`;
  const mine = owers.some(m => m.id === P.youId);
  return mine ? `You owe ${payer.name} ${formatMoney(each, cur)}.` : `${owers.map(nm).join(' & ')} owe ${payer.name} ${formatMoney(each, cur)} each.`;
}
function qxHTML() {
  const P = qxPlan(false), amt = qxAmount(), cur = P.g ? P.g.cur : ((S.groups[0] && S.groups[0].cur) || '$');
  const fr0 = qxFriends(), fr = [...QX.sel.filter(s => s.k === 'p' && !fr0.some(n => qxKey(n) === qxKey(s.v))).map(s => s.v), ...fr0].slice(0, 14), groups = S.groups.slice(0, 8), rec = qxRecents();
  const isP = n => QX.sel.some(s => s.k === 'p' && qxKey(s.v) === qxKey(n)), isG = id => QX.sel.some(s => s.k === 'g' && s.v === id);
  const last = rec[0];
  const payers = P.members.length > 1 ? P.members : [];
  const ok = P.ready && amt > 0 && QX.desc.trim();
  return `<div class="modal qxm" data-a="closemodal"><div class="mpanel qx" role="dialog" aria-label="Add expense">
    <div class="mhd">${ms('add', 20)}<b class="grow">Add expense</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd qxbd">
      <div class="qxamt"><span class="qxcur">${esc(cur)}</span><input class="field big" id="qx-amount" inputmode="decimal" enterkeyhint="next" autocomplete="off" placeholder="0.00" aria-label="Amount" value="${esc(QX.amount)}"></div>
      <input class="field" id="qx-desc" enterkeyhint="done" autocomplete="off" placeholder="What was it for? (Dinner, Uber, Rent…)" aria-label="What was it for?" value="${esc(QX.desc)}" maxlength="80">
      ${!QX.desc && rec.length ? `<div class="qxrec" role="group" aria-label="Recent">${rec.map((r, i) => `<button class="qxr" data-a="qx" data-k="rec" data-i="${i}">${esc(r.d)}</button>`).join('')}</div>` : ''}
      ${last && !QX.amount && !QX.desc && !QX.sel.length ? `<button class="qxrep" data-a="qx" data-k="repeat">${ms('replay', 16)}<span>Same as last time: ${esc(last.d)}, ${esc(formatMoney(last.a, (S.groups.find(x => x.id === last.g) || {}).cur || cur))}</span></button>` : ''}
      <div class="qxlab">Who is it with?</div>
      <div class="qxchips" role="group" aria-label="Who is it with">
        ${fr.map(n => `<button class="qxc" data-a="qx" data-k="p" data-v="${esc(n)}" aria-pressed="${isP(n)}">${av(n, 1)}<span>${esc(n)}</span>${isP(n) ? ms('check', 14) : ''}</button>`).join('')}
        ${QX.adding ? '' : `<button class="qxc add" data-a="qx" data-k="new">${ms('person_add', 16)}<span>Someone new</span></button>`}
      </div>
      ${QX.adding ? `<div class="qxnew"><input class="field" id="qx-new" autocomplete="off" enterkeyhint="done" placeholder="Their name" aria-label="Their name" value="${esc(QX.newName)}" maxlength="40"><button class="gbtn pro sm" data-a="qx" data-k="newok">Add</button><button class="gbtn ghost sm" data-a="qx" data-k="newno">Cancel</button></div>` : ''}
      ${groups.length ? `<div class="qxlab sm">Or a group</div><div class="qxchips" role="group" aria-label="Groups">${groups.map(x => `<button class="qxc grp" data-a="qx" data-k="g" data-v="${x.id}" aria-pressed="${isG(x.id)}">${badge(x, 22)}<span>${esc(x.name)}</span>${isG(x.id) ? ms('check', 14) : ''}</button>`).join('')}</div>` : ''}
      ${P.ready ? `<div class="qxlab">Who paid?</div><div class="qxchips" role="group" aria-label="Who paid">${payers.map(m => `<button class="qxc pay" data-a="qx" data-k="payer" data-v="${m.id}" aria-pressed="${m.id === P.payId}">${av(m.name, 1)}<span>${m.id === P.youId ? 'I did' : esc(m.name)}</span></button>`).join('')}</div>
        <div class="qxlab">How to split</div>
        <div class="qxseg" role="radiogroup" aria-label="How to split"><button role="radio" data-a="qx" data-k="mode" data-v="split" aria-checked="${QX.mode === 'split'}">Split equally</button><button role="radio" data-a="qx" data-k="mode" data-v="covered" aria-checked="${QX.mode === 'covered'}">${P.payId === P.youId ? 'I covered them' : `${esc((P.members.find(m => m.id === P.payId) || {}).name || 'They')} covered me`}</button></div>` : ''}
      <div class="qxsum ${ok ? 'on' : ''}">${ms('info', 16)}<span>${esc(qxSentence(P, amt, cur))}</span></div>
      ${QX.err ? `<div class="err">${ms('info', 16)} ${esc(QX.err)}</div>` : ''}
    </div>
    <div class="mft"><button class="gbtn" data-a="qx" data-k="more">More options</button><button class="gbtn ghost" data-a="qx" data-k="text" title="Type it like a text">${ms('bolt', 16)}</button><span class="grow"></span><button class="gbtn pro" data-a="qx" data-k="save" ${ok ? '' : 'disabled'}>${ms('check', 18)} Add expense</button></div>
  </div></div>`;
}
function qxOpen(preset) {
  Object.assign(QX, { amount: '', desc: '', sel: [], mode: 'split', payer: 'me', cat: 'general', picked: false, adding: false, newName: '', err: '' }, preset || {});
  modal = { kind: 'qx', html: qxHTML }; render(); setTimeout(() => document.getElementById('qx-amount')?.focus(), 60);
}
function qxRedraw(focusId) { render(); if (focusId) { const f0 = document.getElementById(focusId); if (f0) f0.focus(); } if (focusId) setTimeout(() => { const el = document.getElementById(focusId); if (el) { el.focus(); try { const n = el.value.length; el.setSelectionRange(n, n); } catch (x) { } } }); }
function qxSave() {
  const P = qxPlan(true), amt = qxAmount(); if (!P.g || !amt || !QX.desc.trim()) { QX.err = 'Add an amount, what it was for, and who it’s with.'; return qxRedraw(); }
  const payId = P.members.some(m => m.id === QX.payer) ? QX.payer : me(P.g), who = QX.mode === 'covered' ? P.members.filter(m => m.id !== payId) : P.members;
  const e = { id: uid(), desc: QX.desc.trim(), amount: amt, payers: { [payId]: amt }, type: 'equal', values: Object.fromEntries((who.length ? who : P.members).map(m => [m.id, 1])), date: Date.now(), cat: QX.picked ? QX.cat : guessCategory(QX.desc, S.customCats), notes: '' };
  P.g.expenses.push(e); save(); try { postExpenseToChat(P.g, e); } catch (x) { }
  const g = P.g, sentence = qxSentence({ ...P, g, payId }, amt, g.cur);
  modal = null; render();
  say(`Added ${e.desc} · ${formatMoney(amt, g.cur)}. ${sentence}`, () => { const i = g.expenses.indexOf(e); if (i >= 0) g.expenses.splice(i, 1); save(); render(); });
  if (typeof haptic === 'function') haptic('success');
}
function qxClick(t) {
  const k = t.dataset.k, v = t.dataset.v;
  if (k === 'p') { const i = QX.sel.findIndex(s => s.k === 'p' && qxKey(s.v) === qxKey(v)); QX.sel = QX.sel.filter(s => s.k === 'p'); if (i >= 0) QX.sel.splice(i, 1); else QX.sel.push({ k: 'p', v }); QX.payer = 'me'; return qxRedraw(); }
  if (k === 'g') { const on = QX.sel.some(s => s.k === 'g' && s.v === v); QX.sel = on ? [] : [{ k: 'g', v }]; QX.payer = 'me'; return qxRedraw(); }
  if (k === 'payer') { QX.payer = v; return qxRedraw(); }
  if (k === 'mode') { QX.mode = v; return qxRedraw(); }
  if (k === 'new') { QX.adding = true; return qxRedraw('qx-new'); }
  if (k === 'newno') { QX.adding = false; QX.newName = ''; return qxRedraw(); }
  if (k === 'newok') { const n = qxNice(QX.newName); if (!n) return document.getElementById('qx-new')?.focus(); QX.sel = QX.sel.filter(s => s.k === 'p'); if (!QX.sel.some(s => qxKey(s.v) === qxKey(n))) QX.sel.push({ k: 'p', v: n }); QX.adding = false; QX.newName = ''; return qxRedraw(); }
  if (k === 'rec') { const r = qxRecents()[+t.dataset.i]; if (r) { QX.desc = r.d; QX.cat = r.c || 'general'; QX.picked = !!r.c && r.c !== 'general'; } return qxRedraw(QX.amount ? 'qx-desc' : 'qx-amount'); }
  if (k === 'repeat') { const l = S.groups.flatMap(g => g.expenses.filter(e => !e.settle && e.desc !== 'Payment').map(e => ({ g, e }))).sort((a, b) => (b.e.date || 0) - (a.e.date || 0))[0]; if (!l) return;
    const others = Object.keys(l.e.values || {}).filter(id => id !== me(l.g)).map(id => l.g.members.find(m => m.id === id)).filter(Boolean);
    QX.amount = (l.e.amount / 100).toFixed(2); QX.desc = l.e.desc; QX.cat = l.e.cat || 'general'; QX.picked = true;
    QX.sel = others.length > 1 && l.g.members.length === others.length + 1 ? [{ k: 'g', v: l.g.id }] : others.map(m => ({ k: 'p', v: m.name })); QX.payer = mainPayer(l.e) === me(l.g) ? 'me' : mainPayer(l.e); return qxRedraw('qx-amount'); }
  if (k === 'text') { modal = { kind: 'quick', text: '' }; render(); return setTimeout(() => document.getElementById('qa')?.focus()); }
  if (k === 'save') return qxSave();
  if (k === 'more') {
    const P = qxPlan(true); if (!P.g) { QX.err = 'Pick who it’s with first.'; return qxRedraw(); }
    const payId = P.members.some(m => m.id === QX.payer) ? QX.payer : me(P.g), who = QX.mode === 'covered' ? P.members.filter(m => m.id !== payId) : P.members;
    const pre = { paidBy: payId, desc: QX.desc, amount: QX.amount ? amountFromInput(QX.amount) : '', inc: Object.fromEntries(P.g.members.map(m => [m.id, who.some(x => x.id === m.id)])), cat: QX.cat, picked: QX.picked };
    modal = null; render(); return openAdd(P.g, null, pre);
  }
}
// keep what's typed, without redrawing under your fingers
document.addEventListener('input', e => {
  const id = e.target && e.target.id;
  if (id === 'qx-amount') { QX.amount = e.target.value; QX.err = ''; const P = qxPlan(false); const s = document.querySelector('.qxsum span'); if (s) s.textContent = qxSentence(P, qxAmount(), P.g ? P.g.cur : '$'); qxSaveState(); }
  else if (id === 'qx-desc') { QX.desc = e.target.value; QX.err = ''; if (!QX.picked) QX.cat = guessCategory(QX.desc, S.customCats); qxSaveState(); }
  else if (id === 'qx-new') QX.newName = e.target.value;
}, true);
function qxSaveState() {
  const P = qxPlan(false), ok = P.ready && qxAmount() > 0 && QX.desc.trim();
  const b = document.querySelector('.qxm [data-k=save]'); if (b) b.disabled = !ok;
  const s = document.querySelector('.qxsum'); if (s) s.classList.toggle('on', !!ok);
  const r = document.querySelector('.qxrec'); if (r && QX.desc) r.remove();
}
document.addEventListener('keydown', e => {
  if (!modal || modal.kind !== 'qx' || e.key !== 'Enter') return;
  const id = e.target && e.target.id;
  if (id === 'qx-amount') { e.preventDefault(); document.getElementById('qx-desc')?.focus(); }
  else if (id === 'qx-new') { e.preventDefault(); qxClick({ dataset: { k: 'newok' } }); }
  else if (id === 'qx-desc') { e.preventDefault(); const P = qxPlan(false); if (P.ready && qxAmount() > 0 && QX.desc.trim()) qxSave(); else if (!P.ready) { QX.err = 'Pick who it’s with.'; qxRedraw(); } }
}, true);
// the buttons everywhere that used to ask "which group?" now open this
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-a]'); if (!t) return;
  if (t.dataset.a === 'qx') { e.stopPropagation(); qxClick(t); }
  else if (t.dataset.a === 'quickadd') { e.stopPropagation(); qxOpen(); }
}, true);
