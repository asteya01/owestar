/* Undo for everything, the way Spotify does it: change something and a bar says what happened, with Undo (and a
   shortcut like Edit) for a few seconds. Ctrl/⌘+Z undoes, Ctrl/⌘+Shift+Z redoes. Deleted expenses also go to
   "Recently deleted" for 30 days. Plus the small things good apps have: swipe and long-press on rows, pull to
   refresh, sums in amount boxes and a keyboard shortcut sheet. */

// ---------- remember how things were just before each action ----------
const snapState = () => JSON.stringify({ groups: S.groups, friends: S.friends, bills: S.bills || [], customCats: S.customCats || [] });
let PRE = null;
const remember = () => { try { PRE = { s: snapState(), t: Date.now(), used: false }; } catch (e) { PRE = null; } };
['pointerdown', 'keydown', 'change'].forEach(ev => document.addEventListener(ev, e => {
  if (ev === 'keydown' && !(e.key === 'Enter' || ((e.ctrlKey || e.metaKey) && !/^[zy]$/i.test(e.key)))) return;
  remember();
}, true));
function restoreState(js) {
  const o = JSON.parse(js);
  S.groups = o.groups; S.friends = o.friends; S.bills = o.bills; S.customCats = o.customCats;
  // never leave someone on a screen for something that no longer exists
  if (route.g && !S.groups.some(g => g.id === route.g)) route = { v: 'groups' };
  if (route.v === 'friend' && !S.friends.some(f => f.id === route.f)) route = { v: 'friends' };
  if (route.v === 'add' && form && form.id && !S.groups.some(g => g.expenses.some(e => e.id === form.id))) route = route.g ? { v: 'group', g: route.g } : { v: 'home' };
  modal = null; sheet = null;
}

// ---------- recently deleted ----------
const TRASH_DAYS = () => (typeof isMax === 'function' && isMax()) ? 365 : 30, TRASH_MAX = () => TRASH_DAYS() > 30 ? 600 : 80;
S.trash = (S.trash || []).filter(x => Date.now() - x.at < TRASH_DAYS() * 864e5).slice(-TRASH_MAX());
function trashDiff(beforeJs) {
  try {
    const before = JSON.parse(beforeJs), nowIds = new Set(S.groups.flatMap(g => g.expenses.map(e => e.id)));
    before.groups.forEach(g => g.expenses.forEach(e => {
      if (!nowIds.has(e.id) && !e.settle && !S.trash.some(x => x.e.id === e.id)) S.trash.push({ e, gid: g.id, gname: g.name, at: Date.now() });
    }));
    const keep = new Set(S.groups.flatMap(g => g.expenses.map(e => e.id)));
    S.trash = S.trash.filter(x => !keep.has(x.e.id)).slice(-TRASH_MAX());
  } catch (e) { /* never block */ }
}
function trashModal() {
  const list = S.trash.slice().reverse();
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Recently deleted" style="max-width:520px"><div class="mhd">${ms('delete', 20)}<b class="grow">Recently deleted</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd">${S.trash.length ? `<div class="faint" style="margin-bottom:8px">Deleted expenses stay here for ${TRASH_DAYS() > 30 ? 'a year' : '30 days'}.</div>` + S.trash.slice().reverse().map(x => `<div class="lrow">${tile(x.e.cat, 34)}<div class="grow"><div class="t">${esc(x.e.desc)} · <span class="num">${esc(formatMoney(x.e.amount, (S.groups.find(g => g.id === x.gid) || {}).cur || '$'))}</span></div><div class="s">${esc(x.gname)} · deleted ${esc(sdate(x.at))}</div></div>${S.groups.some(g => g.id === x.gid) ? `<button class="gbtn sm" data-a="trashrestore" data-id="${x.e.id}">Restore</button>` : `<span class="faint" style="font-size:12.5px">Group deleted</span>`}</div>`).join('') : `<div class="empty" style="padding:24px 8px;text-align:center">${ms('delete', 28)}<div style="margin-top:8px"><b>Nothing here</b></div><div class="muted">Expenses you delete stay here for ${TRASH_DAYS() > 30 ? 'a year' : '30 days'}.</div></div>`}</div></div></div>` };
  render();
}

// ---------- the bar: every change gets Undo; Undo gets Redo ----------
let UNDO = null, REDO = null;
const _sayUndo = say;
say = function (msg, undo, opts) {
  opts = opts || {};
  if (opts.noUndo) return _sayUndo(msg, undo, opts);
  let fn = undo, act = opts.act;
  const pre = PRE && !PRE.used && Date.now() - PRE.t < 3000 ? PRE : null;
  let changed = false, now = null;
  if (pre) { try { now = snapState(); changed = now !== pre.s; } catch (e) { /* skip */ } }
  if (changed) {
    pre.used = true; trashDiff(pre.s);
    if (!fn) { const s = pre.s; fn = () => restoreState(s); }
    if (!act) {   // one new expense? offer to edit it right away
      try {
        const old = new Set(JSON.parse(pre.s).groups.flatMap(g => g.expenses.map(e => e.id)));
        const fresh = S.groups.flatMap(g => g.expenses.filter(e => !old.has(e.id) && !e.settle).map(e => [g, e]));
        if (fresh.length === 1) { const [g, e] = fresh[0]; act = { label: 'Edit', fn: () => { if (S.groups.includes(g) && g.expenses.includes(e)) openAdd(g, e); } }; }
      } catch (e) { /* skip */ }
    }
  } else if (!fn && toast && toast.undo && Date.now() - toast.t < 3000) {
    // an informational note right after a change (a budget heads-up, say) keeps the change's Undo
    fn = toast.raw || toast.undo; act = act || toast.act;
  }
  if (!fn) return _sayUndo(msg, undefined, { ...opts, act });
  const raw = fn;
  const wrapped = () => {
    const before = snapState();
    raw(); trashDiff(before);
    REDO = { s: before, t: Date.now() }; UNDO = null; save(); render();
    if (typeof haptic === 'function') haptic('select');
    _sayUndo('Undone', undefined, { icon: 'undo', act: { label: 'Redo', fn: doRedo }, noUndo: true });
  };
  UNDO = { fn: wrapped, t: Date.now() };
  const r = _sayUndo(msg, wrapped, { ...opts, act });
  if (toast) toast.raw = raw;
  return r;
};
function doRedo() {
  if (!REDO || Date.now() - REDO.t > 120e3) return;
  const after = REDO.s, before = snapState(); REDO = null;
  restoreState(after); trashDiff(before); save(); render();
  UNDO = { fn: () => { const b2 = snapState(); restoreState(before); trashDiff(b2); REDO = { s: b2, t: Date.now() }; save(); render(); _sayUndo('Undone', undefined, { icon: 'undo', act: { label: 'Redo', fn: doRedo }, noUndo: true }); }, t: Date.now() };
  _sayUndo('Redone', UNDO.fn, { icon: 'redo', noUndo: true });
}
const typing = el => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || typing(e.target)) return;
  const k = e.key.toLowerCase();
  if (k === 'z' && !e.shiftKey && UNDO && Date.now() - UNDO.t < 120e3) { e.preventDefault(); const f = UNDO.fn; UNDO = null; toast = null; f(); }
  else if ((k === 'z' && e.shiftKey) || k === 'y') { if (REDO) { e.preventDefault(); doRedo(); } }
});

// ---------- sums in amount boxes ----------
function calcHint(raw, cur) {
  const c = calcCents(raw); if (c == null) return '';
  return `<div class="calchint" aria-live="polite"><span class="faint">${esc(String(raw).replace(/\*/g, '×').replace(/\//g, '÷'))}</span> = <b class="num">${esc(formatMoney(c, cur || '$'))}</b></div>`;
}
document.addEventListener('focusout', e => {
  if (!e.target || e.target.id !== 'f-amount' || !e.target.isConnected) return;   // a redraw, not the person leaving the box
  setTimeout(() => { const a = document.activeElement; if (a && a.id === 'f-amount') return; if (form && form.amountRaw != null && calcCents(form.amountRaw) != null) { form.amountRaw = null; render(); } }, 0);
});

// ---------- rows: swipe (phones), long-press (phones), right-click (laptop) ----------
// Phone layout: swipe a row left and a red Remove tile slides out (tap it, or swipe all the way). Wide layout: a Remove button.
const TOUCHY = matchMedia('(pointer: coarse)').matches;
const phoneLayout = () => !app.classList.contains('wide');
function rowExpense(row) { const g = G(); return g && row && g.expenses.find(x => x.id === row.dataset.id) ? [g, g.expenses.find(x => x.id === row.dataset.id)] : null; }
function rowBill(row) { return row && row.dataset.swd === 'bill' ? (S.bills || []).find(x => x.id === row.dataset.id) || null : null; }
const rowKnown = row => row.dataset.swd === 'bill' ? !!rowBill(row) : !!rowExpense(row);
let SW = null, LP_AT = 0, OPEN = null;
const OPEN_X = 100, FULL_X = 230;
function closeRow(row, quick) {
  if (!row) return; if (OPEN === row) OPEN = null;
  row.style.transition = quick ? 'none' : 'transform .3s cubic-bezier(.22,1.25,.36,1)'; row.style.transform = '';
  setTimeout(() => { row.style.transition = ''; row.classList.remove('swiping', 'swopen'); delete row.dataset.swipe; const b = row.querySelector(':scope > .swbtn'); if (b) b.remove(); }, quick ? 0 : 320);
}
function removeRow(row) {
  if (!row || !row.isConnected || !rowKnown(row)) return;
  row.classList.add('swgone'); row.style.transition = 'transform .2s ease-in, opacity .2s'; row.style.transform = 'translateX(-115%)'; row.style.opacity = '0';
  setTimeout(() => {
    OPEN = null;
    if (row.dataset.swd === 'bill') {
      const i = S.bills.findIndex(x => x.id === row.dataset.id); if (i < 0) return;
      remember(); const [rm] = S.bills.splice(i, 1); save();
      say(`Removed ${rm.label}`, () => { if (!S.bills.some(x => x.id === rm.id)) S.bills.splice(Math.min(i, S.bills.length), 0, rm); save(); });
    } else {
      const r = rowExpense(row); if (!r) return; const [g, ex] = r;
      remember(); const i = g.expenses.indexOf(ex); g.expenses.splice(i, 1); save();
      say(`Deleted “${ex.desc}”`, () => { if (!g.expenses.includes(ex)) g.expenses.splice(Math.min(i, g.expenses.length), 0, ex); });
    }
  }, 190);
}
document.addEventListener('pointerdown', e => {
  const t = e.target;
  if (OPEN && !(t.closest && t.closest('.swbtn')) && !(t.closest && t.closest('.swrow') === OPEN)) closeRow(OPEN);
  if (!phoneLayout() || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const row = t.closest && t.closest('.swrow[data-id]'); if (!row || !rowKnown(row) || (t.closest && t.closest('.swbtn'))) return;
  const isEx = row.classList.contains('ex');
  SW = { row, x0: e.clientX, y0: e.clientY, dx: 0, on: false, base: OPEN === row ? -OPEN_X : 0, lp: isEx && e.pointerType === 'touch' ? setTimeout(() => { if (SW && !SW.on && SW.row === row) { SW.lp = null; LP_AT = Date.now(); if (typeof haptic === 'function') haptic('heavy'); row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: e.clientX, clientY: e.clientY })); SW = null; } }, 520) : null };
}, { passive: true });
document.addEventListener('pointermove', e => {
  if (!SW) return;
  const dx = e.clientX - SW.x0, dy = e.clientY - SW.y0;
  if (Math.abs(dx) > 6 || Math.abs(dy) > 6) { clearTimeout(SW.lp); SW.lp = null; }
  if (!SW.on) {
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      SW.on = true; const row = SW.row; row.classList.add('swiping');
      if (!row.querySelector(':scope > .swbtn')) row.insertAdjacentHTML('beforeend', `<button class="swbtn" data-a="swremove" aria-label="Remove">${ms('delete', 22)}<span>Remove</span></button>`);
      try { row.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
    } else if (Math.abs(dy) > 10) { SW = null; return; } else return;
  }
  const isEx = SW.row.classList.contains('ex') && !(SW.row.classList.contains('tap') === false);
  const lo = -FULL_X - 30, hi = SW.row.classList.contains('ex') && SW.row.classList.contains('tap') ? 120 : 0;
  SW.dx = Math.max(lo, Math.min(hi, SW.base + dx));
  SW.row.style.transform = `translateX(${SW.dx}px)`;
  SW.row.dataset.swipe = SW.dx < -72 ? 'del' : SW.dx > 72 ? 'edit' : '';
  if ((SW.dx < -72 || SW.dx > 72) && !SW.buzzed) { SW.buzzed = true; if (typeof haptic === 'function') haptic('select'); } else if (Math.abs(SW.dx) < 72) SW.buzzed = false;
}, { passive: true });
const endSwipe = () => {
  if (!SW) return; clearTimeout(SW.lp);
  const { row, dx, on } = SW; SW = null; if (!on) return;
  if (!rowKnown(row)) { closeRow(row, true); return; }
  if (dx <= -FULL_X) { removeRow(row); return; }
  if (dx < -72) {   // hold it open so the Remove tile can be tapped
    OPEN = row; row.classList.add('swopen'); row.style.transition = 'transform .32s cubic-bezier(.22,1.25,.36,1)'; row.style.transform = `translateX(${-OPEN_X}px)`;
    setTimeout(() => { row.style.transition = ''; row.classList.remove('swiping'); }, 330); return;
  }
  closeRow(row);
  if (dx > 72 && row.classList.contains('ex')) { const r = rowExpense(row); if (r && !r[1].settle) setTimeout(() => openAdd(r[0], r[1]), 120); }
};
document.addEventListener('pointerup', endSwipe, { passive: true });
document.addEventListener('pointercancel', endSwipe, { passive: true });
// the Remove tile, and: the tap that ends a swipe (or closes an open row) must not also open the row
document.addEventListener('click', e => {
  const btn = e.target.closest && e.target.closest('.swbtn');
  if (btn) { e.stopPropagation(); e.preventDefault(); removeRow(btn.closest('.swrow')); return; }
  const row = e.target.closest && e.target.closest('.swrow.swiping, .swrow.swopen');
  if (row || Date.now() - LP_AT < 700) { e.stopPropagation(); e.preventDefault(); if (row && row === OPEN && !row.classList.contains('swiping')) closeRow(row); }
}, true);
document.addEventListener('scroll', () => { if (OPEN) closeRow(OPEN); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && OPEN) closeRow(OPEN); });
// a phone's own long-press menu event would open the same menu twice
app.addEventListener('contextmenu', e => { if (Date.now() - LP_AT < 800 && !e.isTrusted === false) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);

// ---------- pull to refresh (phones) ----------
let PULL = null;
document.addEventListener('touchstart', e => {
  const b = app.querySelector('.body'); if (!b || b.scrollTop > 0 || modal || sheet || !e.target.closest || !e.target.closest('.body') || e.target.closest('.ex,.sheet,.mpanel,input,textarea')) return;
  PULL = { y0: e.touches[0].clientY, dy: 0, b };
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!PULL) return; const dy = e.touches[0].clientY - PULL.y0;
  if (dy < 0 || PULL.b.scrollTop > 0) { PULL = null; return; }
  PULL.dy = Math.min(120, dy * .5);
  let ind = app.querySelector('.ptr'); if (!ind) { ind = document.createElement('div'); ind.className = 'ptr'; ind.innerHTML = `${LOGO(30)}`; PULL.b.parentElement.appendChild(ind); }
  ind.style.transform = `translate(-50%,${PULL.dy - 40}px) rotate(${PULL.dy * 3}deg)`; ind.style.opacity = Math.min(1, PULL.dy / 60);
  if (PULL.dy >= 70 && !PULL.ready) { PULL.ready = true; if (typeof haptic === 'function') haptic('select'); }
}, { passive: true });
document.addEventListener('touchend', () => {
  if (!PULL) return; const ready = PULL.dy >= 70; PULL = null;
  const ind = app.querySelector('.ptr'); if (!ind) return;
  if (!ready) { ind.style.transition = 'transform .3s, opacity .3s'; ind.style.opacity = 0; setTimeout(() => ind.remove(), 300); return; }
  ind.classList.add('spin');
  const jobs = [];
  try { if (S.sync && S.sync.key && typeof runSync === 'function') jobs.push(runSync(true)); } catch (e) { /* offline */ }
  try { if (typeof connectAll === 'function') connectAll(); } catch (e) { /* fine */ }
  try { if (typeof refreshPro === 'function') jobs.push(refreshPro()); } catch (e) { /* fine */ }
  Promise.race([Promise.allSettled(jobs), new Promise(r => setTimeout(r, 4000))]).then(() => setTimeout(() => {
    ind.remove(); render(); say(S.sync && S.sync.key ? 'Up to date' : 'All caught up', undefined, { icon: 'check', noUndo: true });
  }, 500));
}, { passive: true });

// ---------- keyboard shortcuts ----------
function shortcutsModal() {
  const K = PLATFORM === 'darwin' ? '⌘' : 'Ctrl';
  const rows = [[`${K} K`, 'Describe an expense'], [`${K} N`, 'New expense'], [`${K} S`, 'Scan a bill'], [`${K} D`, 'Add a friend'], [`${K} F`, 'Search in a group'], [`${K} Z`, 'Undo'], [`${K} ⇧ Z`, 'Redo'], ['Esc', 'Close'], ['?', 'This list']];
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Keyboard shortcuts" style="max-width:420px"><div class="mhd">${ms('keyboard', 20)}<b class="grow">Keyboard shortcuts</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd kbd">${rows.map(([k, d]) => `<div class="kr"><span class="grow">${d}</span><span>${k.split(' ').map(x => `<kbd>${x}</kbd>`).join('')}</span></div>`).join('')}</div></div></div>` };
  render();
}
document.addEventListener('keydown', e => { if (e.key === '?' && !typing(e.target) && !modal && route.v !== 'welcome') { e.preventDefault(); shortcutsModal(); } });

// ---------- clicks and settings ----------
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-a]'); if (!t) return;
  const a = t.dataset.a;
  if (a === 'trashopen') { e.stopPropagation(); trashModal(); }
  else if (a === 'shortcuts') { e.stopPropagation(); shortcutsModal(); }
  else if (a === 'trashrestore') {
    e.stopPropagation(); const x = S.trash.find(y => y.e.id === t.dataset.id), g = x && S.groups.find(gg => gg.id === x.gid); if (!g) return;
    remember(); g.expenses.push(x.e); S.trash = S.trash.filter(y => y !== x); save(); render();
    say(`Restored “${x.e.desc}” to ${g.name}`, () => { const i = g.expenses.indexOf(x.e); if (i >= 0) g.expenses.splice(i, 1); }, { act: { label: 'View', fn: () => { modal = null; go({ v: 'group', g: g.id }); } } });
  }
}, true);
if (typeof settingsScreen === 'function') {
  const _ssU = settingsScreen;
  settingsScreen = function () {
    const h = _ssU(), n = S.trash.length;
    const rows = `<div class="setrow"><div class="si" style="--c:#475467">${ms('delete')}</div><div class="grow"><div class="st">Recently deleted</div><div class="sd">${n ? `${plural(n, 'expense')} you can bring back, for ${TRASH_DAYS() > 30 ? 'a year' : '30 days'}` : `Deleted expenses stay here for ${TRASH_DAYS() > 30 ? 'a year' : '30 days'}`}</div></div><button class="gbtn sm" data-a="trashopen">Open</button></div>`
      + (TOUCHY ? '' : `<div class="setrow"><div class="si" style="--c:#475467">${ms('keyboard')}</div><div class="grow"><div class="st">Keyboard shortcuts</div><div class="sd">Press ? anywhere to see them</div></div><button class="gbtn sm" data-a="shortcuts">Show</button></div>`);
    const i = h.indexOf('<div class="sec">Your data</div>'); if (i < 0) return h;
    const j = h.indexOf('<div class="card setgroup">', i); if (j < 0) return h;
    const k = j + '<div class="card setgroup">'.length;
    return h.slice(0, k) + rows + h.slice(k);
  };
}

// ---------- the keyboard (phones): nothing you need hides behind it ----------
// When the on-screen keyboard opens, the Save button and the box you're typing in move above it; the tab bar steps
// aside; Return on the amount moves to the description; dragging down puts the keyboard away.
(function keyboard() {
  const vv = window.visualViewport; if (!vv || !TOUCHY) return;
  const sync = () => {
    const kb = Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop));
    const open = kb > 120 && document.activeElement && typing(document.activeElement);
    app.classList.toggle('kb', !!open); app.style.setProperty('--kb', (open ? kb : 0) + 'px');
  };
  vv.addEventListener('resize', sync); vv.addEventListener('scroll', sync);
  document.addEventListener('focusin', e => { if (!typing(e.target)) return; setTimeout(() => { sync(); const r = e.target.getBoundingClientRect(); if (r.bottom > vv.height - 24 || r.top < 60) e.target.scrollIntoView({ block: 'center', behavior: REDUCE() ? 'auto' : 'smooth' }); }, 280); });
  document.addEventListener('focusout', () => setTimeout(sync, 80));
  let ky = null;
  document.addEventListener('touchstart', e => { ky = app.classList.contains('kb') && !typing(e.target) ? e.touches[0].clientY : null; }, { passive: true });
  document.addEventListener('touchmove', e => { if (ky == null) return; if (e.touches[0].clientY - ky > 56) { ky = null; const a = document.activeElement; if (a && typing(a)) { a.blur(); if (typeof haptic === 'function') haptic('soft'); } } }, { passive: true });
})();
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.shiftKey) return;
  if (e.target.id === 'f-amount') { e.preventDefault(); document.getElementById('f-desc')?.focus(); }
  else if (e.target.id === 'f-desc' && TOUCHY) { e.preventDefault(); e.target.blur(); }
});
