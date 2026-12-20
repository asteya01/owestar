/* The demo, and setting up for real.
   New installs start empty. Everything made up (Sam, Alex, Priya, Jordan, the Lake trip, Flat 4B, their rent and
   subscriptions) lives only inside a one-minute demo that never saves, never syncs and never sends a notification.
   When the demo ends, the made-up data is gone and a short checklist helps you add your own: your name, your groups,
   your people, your bills and subscriptions, when you want reminders, sync and Premium. */

const DEMO = { on: false, step: 0, saved: null, first: false, el: null };
// Older versions saved the made-up friends as if they were real. If that's all someone has (nothing of their own
// added), quietly start them fresh, so they get the welcome screen and the demo like everyone else.
(function untouchedSample() {
  if (S.settings.demoV) return; S.settings.demoV = 1;
  if (navigator.webdriver && !window.__REAL_START) return;
  const d = demo(), cnt = id => (d.groups.find(g => g.id === id) || { expenses: [] }).expenses.length;
  const onlySample = S.groups.length && S.groups.every(g => (g.id === 'lake' || g.id === 'flat') && g.expenses.length === cnt(g.id) && g.members.length === 3)
    && S.friends.every(f => /^f_(sam|alex|priya|jordan)$/.test(f.id)) && (S.bills || []).length <= 3 && !(S.sync && S.sync.key) && !(S.chats || []).length;
  if (onlySample) { S.groups = []; S.friends = []; S.bills = []; S.welcomed = false; S.settings.setupHidden = false; }
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  if (onlySample && typeof route !== 'undefined') route.v = 'welcome';
})();
const isSample = () => S.groups.some(g => g.id === 'lake' || g.id === 'flat') || S.friends.some(f => /^f_(sam|alex|priya|jordan)$/.test(f.id));

// The steps. Each one shows a real screen of the app with made-up data and points at the part that matters.
const DEMO_STEPS = [
  { r: { v: 'home' }, t: '.qhero, .trio, .hero, .qhome', h: 'Everything you share, in one number',
    p: 'This is a demo with made-up friends. Owestar adds up every group into what you’re owed and what you owe.' },
  { r: { v: 'group', g: 'lake' }, t: '.exlist, .elist, .body .card.flush, .body .card', h: 'Every expense, split fairly',
    p: 'Sam paid for groceries, Alex for gas, you for the cabin. Owestar works out everyone’s share to the cent.' },
  { r: { v: 'group', g: 'lake' }, t: '.iqbar', h: 'Add it like a text',
    p: 'Type “Dinner 84 paid by Sam” and it’s added and split. Or snap a receipt and tap who had what.', type: 'Dinner 84 paid by Sam' },
  { r: { v: 'owe' }, t: '.body .card, .body section', h: 'Settle in the fewest payments',
    p: 'Instead of a web of IOUs, Owestar tells each person exactly who to pay, and links Venmo, PayPal or Cash App.' },
  { r: { v: 'rent' }, t: '.body .card, .body section', h: 'Rent and subscriptions repeat themselves',
    p: 'Rent on the 1st, Internet on the 15th, a shared subscription on the 3rd. Owestar adds them each month and nudges people before they’re due.', notes: true },
  { r: { v: 'total' }, t: '.stats, .body .card', h: 'See where it all goes',
    p: 'Insights by category and month. With Max, your whole year becomes a Year in review to share.' },
  { r: { v: 'friends' }, t: '.lk-card, .body .card', h: 'Add friends. Lock things together.',
    p: 'Add one friend or a whole group. Then lock adding expenses, edits or payments with them. A lock only starts when everyone says yes.' },
];

function demoStart(first) {
  if (DEMO.on) return;
  try { DEMO.saved = JSON.stringify(S); } catch (e) { return say('Couldn’t start the demo.'); }
  const d = demo(); d.settings = S.settings; d.me = { ...S.me, name: S.me && S.me.name && S.me.name !== 'You' ? S.me.name : 'You' };
  d.welcomed = true; d.demoMode = true; d.chats = []; d.reminders = []; d.sync = undefined; d.pro = S.pro; d.trash = [];
  S = d; Object.assign(DEMO, { on: true, step: 0, first: !!first });
  if (typeof UNDO !== 'undefined') { UNDO = null; REDO = null; } toast = null; modal = null; sheet = null;
  document.documentElement.classList.add('demo-on');
  demoGo(0);
}
function demoGo(i) {
  DEMO.step = Math.max(0, Math.min(DEMO_STEPS.length, i));
  if (typeof haptic === 'function') haptic('select');
  modal = null; sheet = null;
  if (DEMO.step < DEMO_STEPS.length) { const s = DEMO_STEPS[DEMO.step]; go({ ...s.r }); if (s.notes) setTimeout(demoNotes, 900); }
  else go({ v: 'home' });
  demoPaint();
}
// Made-up notifications for the bills step: the phone previews show real-looking banners, elsewhere a quiet card.
function demoNotes() {
  if (!DEMO.on) return;
  if (typeof window.simulateNotes === 'function') { try { window.simulateNotes(); return; } catch (e) {} }
  say('Preview: “Rent’s due Friday. Priya and Jordan, your shares are ready.”', null, { icon: 'notifications', noUndo: true, ms: 4200 });
}
function demoEnd(keepGoing) {
  if (!DEMO.on) return;
  try { const o = JSON.parse(DEMO.saved); o.settings.demoSeen = true; DEMO.saved = JSON.stringify(o); } catch (e) {}
  DEMO.on = false; document.documentElement.classList.remove('demo-on');
  try { S = JSON.parse(DEMO.saved); } catch (e) { S = demo(); S.groups = []; S.friends = []; S.bills = []; }
  DEMO.saved = null; S.welcomed = true; delete S.demoMode;
  if (typeof UNDO !== 'undefined') { UNDO = null; REDO = null; } toast = null; modal = null; sheet = null;
  if (DEMO.el) { DEMO.el.remove(); DEMO.el = null; }
  save(); go({ v: 'home' });
  if (keepGoing) { S.settings.setupHidden = false; save(); render(); say('The demo friends are gone. Now let’s add yours.', null, { icon: 'checklist', noUndo: true }); }
}

// The coach card and spotlight live outside the app, so redraws never wipe them.
function demoPaint() {
  if (!DEMO.on) return;
  if (!DEMO.el) { DEMO.el = document.createElement('div'); DEMO.el.className = 'demo-layer'; DEMO.el.setAttribute('role', 'dialog'); DEMO.el.setAttribute('aria-label', 'Owestar demo'); document.body.appendChild(DEMO.el);
    DEMO.el.addEventListener('click', demoClick); }
  const n = DEMO_STEPS.length, i = DEMO.step, end = i >= n, s = DEMO_STEPS[i];
  DEMO.el.innerHTML = `<div class="demo-spot" aria-hidden="true"></div><div class="demo-pill">${ms('play_circle', 16)} Demo · made-up friends and money<button data-d="skip">${DEMO.first ? 'Skip' : 'Exit'}</button></div>
    <div class="demo-card ${end ? 'end' : ''}">${end ? `
      <div class="demo-star">${owMark(64, true)}</div><h3>Now make it yours</h3>
      <p>The demo friends, groups and subscriptions go away. Next, a short checklist: your name, your first group, the people you split with, your rent and subscriptions, and when you want reminders.</p>
      <div class="demo-acts"><button class="gbtn" data-d="again">${ms('replay', 18)} Watch again</button><button class="gbtn pro" data-d="mine">Start mine ${ms('arrow_forward', 18)}</button></div>
      <button class="gbtn demo-import" data-d="friends">${ms('person_add', 18)} Add friends</button>
      <button class="gbtn demo-import" data-d="import">${ms('swap_horiz', 18)} Import from Splitwise</button>` : `
      <div class="demo-dots">${DEMO_STEPS.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'on' : ''}"></i>`).join('')}<span>${i + 1} of ${n}</span></div>
      <h3>${s.h}</h3><p>${s.p}</p>
      <div class="demo-acts"><button class="gbtn ghost" data-d="back" ${i ? '' : 'disabled'} aria-label="Back">${ms('arrow_back', 18)}</button><span class="grow"></span><button class="gbtn pro" data-d="next">${i === n - 1 ? 'Finish' : 'Next'} ${ms('arrow_forward', 18)}</button></div>`}
    </div>`;
  demoTrackStart();
  if (s && s.type) demoType(s.type);
}
// The spotlight follows its target every frame while it moves (screens rise in, numbers count up, the page scrolls),
// then rests. It never measures a half-animated card, so it always sits exactly on the thing it points at.
let DEMO_TRACK = 0, DEMO_LAST = '';
function demoTarget() {
  const s = DEMO_STEPS[DEMO.step]; if (!s) return null;
  for (const q of s.t.split(',')) { const c = [...app.querySelectorAll(q.trim())].find(x => { const r = x.getBoundingClientRect(); return r.width > 40 && r.height > 20; }); if (c) return c; }
  return null;
}
function demoSpot() {
  if (!DEMO.on || !DEMO.el) return;
  const spot = DEMO.el.querySelector('.demo-spot');
  const el = demoTarget();
  if (!el) { spot.style.opacity = '0'; return; }
  if (!DEMO.scrolled || DEMO.scrolled !== DEMO.step) { DEMO.scrolled = DEMO.step; el.scrollIntoView({ block: 'center', behavior: 'instant' }); }
  const r = el.getBoundingClientRect(), pad = 8, maxH = innerHeight * .5;
  const h = Math.min(r.height + pad * 2, maxH);
  const key = [r.left, r.top, r.width, h].map(v => Math.round(v * 2)).join();
  if (key === DEMO_LAST && spot.style.opacity === '1') return;
  DEMO_LAST = key;
  // Centre tall targets on screen: a box that is cut off by the card or the edge is nudged into view.
  Object.assign(spot.style, { opacity: '1', transform: `translate3d(${r.left - pad}px,${r.top - pad}px,0)`, width: (r.width + pad * 2) + 'px', height: h + 'px' });
}
function demoTrackStart() {
  cancelAnimationFrame(DEMO_TRACK); DEMO_LAST = '';
  const t0 = performance.now();
  const tick = () => { if (!DEMO.on) return; demoSpot(); DEMO_TRACK = requestAnimationFrame(tick); };
  DEMO_TRACK = requestAnimationFrame(tick);
}
let DEMO_TYPE = 0;
function demoType(text) {
  clearInterval(DEMO_TYPE); let k = 0;
  setTimeout(() => { const inp = document.getElementById('iq'); if (!inp || !DEMO.on) return;
    DEMO_TYPE = setInterval(() => { if (!DEMO.on || !document.body.contains(inp)) return clearInterval(DEMO_TYPE); inp.value = text.slice(0, ++k); if (k >= text.length) clearInterval(DEMO_TYPE); }, 55); }, 500);
}
function demoClick(e) {
  const b = e.target.closest('[data-d]'); if (!b) return; e.stopPropagation();
  const d = b.dataset.d;
  if (d === 'next') demoGo(DEMO.step + 1);
  else if (d === 'back') demoGo(DEMO.step - 1);
  else if (d === 'again') demoGo(0);
  else if (d === 'mine' || d === 'skip') demoEnd(true);
  else if (d === 'friends') { demoEnd(true); setTimeout(() => { go({ v: 'friends' }); setTimeout(() => { if (typeof afOpen === 'function') afOpen(); }, 350); }, 450); }
  else if (d === 'import') { demoEnd(true); setTimeout(() => { if (typeof wowImportOpen === 'function') wowImportOpen(); }, 450); }
}
// A big, hard-to-miss way in: a banner at the top of Home (and of Premium) until you've watched the demo once,
// and a Demo button in the top bar on every screen until then.
function demoBannerHTML() {
  return `<button class="demobtn demohero" data-a="demostart"><span class="dbic">${ms('play_circle', 34)}</span><span class="grow"><b>Watch the one-minute demo</b><span>See how Owestar works with made-up friends. Nothing is saved.</span></span><span class="dbgo">Play ${ms('arrow_forward', 18)}</span></button>`;
}
function demoDecorate() {
  if (DEMO.on || S.demoMode || !S.welcomed) return;
  const seen = !!S.settings.demoSeen;
  if (!seen && (route.v === 'home' || route.v === 'pro') && !app.querySelector('.demohero')) {
    const body = app.querySelector('.body'); if (body) { const inner = body.firstElementChild && body.firstElementChild.classList.contains('wrap') ? body.firstElementChild : body; inner.insertAdjacentHTML('afterbegin', demoBannerHTML()); }
  }
  if (!seen && !app.querySelector('.demotop')) {
    const pro = app.querySelector('.propill, .tpro');
    if (pro) pro.insertAdjacentHTML('beforebegin', `<button class="demotop" data-a="demostart" aria-label="Watch the demo">${ms('play_circle', 18)}<span>Demo</span></button>`);
  }
}
// Keep the spotlight on the right thing as screens redraw, scroll or resize.
{ const _r = render; render = function () { const out = _r.apply(this, arguments); if (DEMO.on) requestAnimationFrame(demoSpot); else try { demoDecorate(); } catch (e) {} return out; }; }
addEventListener('resize', () => DEMO.on && demoSpot());
addEventListener('scroll', () => DEMO.on && demoSpot(), true);
addEventListener('keydown', e => { if (!DEMO.on) return; if (e.key === 'ArrowRight') demoGo(DEMO.step + 1); else if (e.key === 'ArrowLeft') demoGo(DEMO.step - 1); else if (e.key === 'Escape') demoEnd(true); });
// Nothing from the demo is ever stored or sent, and it never asks for permissions.
if (typeof maybeAskNotifications === 'function') { const _m = maybeAskNotifications; maybeAskNotifications = function () { if (DEMO.on || (S && S.demoMode)) return; return _m.apply(this, arguments); }; }
{ const _s = save; save = function () { if (DEMO.on || (S && S.demoMode)) return; return _s.apply(this, arguments); }; }

// ---------- Setting up for real ----------
function setupItems() {
  const named = S.me && S.me.name && S.me.name !== 'You', n = S.settings.notify || {};
  const people = S.friends.length || S.groups.some(g => g.members.length > 1);
  return [
    { k: 'name', ic: 'person', t: 'Add your name', s: 'So friends know who’s asking', done: named, a: 'setupname' },
    { k: 'group', ic: 'group_add', t: 'Make your first group', s: 'A trip, your home, a couple, a night out', done: S.groups.length > 0, a: 'newgroup' },
    { k: 'people', ic: 'person_add', t: 'Add the people you split with', s: 'They don’t need the app to see their share', done: !!people, a: 'addfriend' },
    { k: 'bills', ic: 'event_repeat', t: 'Add rent, bills and subscriptions', s: S.groups.length ? 'Pick the amount and the day it’s due' : 'Make a group first, then add what repeats', done: (S.bills || []).length > 0, a: S.groups.length ? 'setupbills' : 'newgroup' },
    { k: 'remind', ic: 'notifications', t: 'Choose when to get reminders', s: 'Before bills are due, and quiet hours you pick', done: !!n.asked, a: 'setupremind' },
    { k: 'sync', ic: 'cloud', t: 'Sync your phone and computer', s: 'Continue with Apple or Google, or use a code', done: !!(S.sync && S.sync.key), a: 'setupsync' },
    { k: 'pro', ic: 'workspace_premium', t: 'Look at Premium', s: 'Pro from $1.25 a month. Max adds Year in review', done: typeof isPro === 'function' && isPro() && !(typeof PRO_PREVIEW !== 'undefined' && PRO_PREVIEW), a: 'setuppro', optional: true },
  ];
}
function ownSetupCard() {
  if (DEMO.on || S.demoMode) return '';
  const sample = isSample();
  const sampleCard = sample && !S.settings.sampleKept ? `<div class="card setup sample"><div class="row" style="gap:12px;align-items:flex-start">${ms('school', 22)}<div class="grow"><b>Sample groups from the demo</b><div class="muted">${esc(S.groups.filter(g => g.id === 'lake' || g.id === 'flat').map(g => g.name).join(' and ') || 'Some friends')} came with an earlier version. Remove them and start with your own?</div>
      <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="gbtn pro" data-a="sampleremove" style="min-height:44px">Remove sample data</button><button class="gbtn" data-a="demostart" style="min-height:44px">${ms('play_circle', 20)} Watch the demo</button><button class="gbtn sm ghost" data-a="samplekeep">Keep them</button></div></div></div></div>` : '';
  if (S.settings.setupHidden) return sampleCard;
  const items = setupItems(), need = items.filter(x => !x.optional), done = need.filter(x => x.done).length;
  if (done === need.length) return sampleCard;
  const next = items.find(x => !x.done);
  return sampleCard + `<section class="card setup" aria-label="Set up Owestar">
    <div class="row" style="gap:12px;align-items:center"><span class="setup-ring" style="--p:${(done / need.length * 100).toFixed(0)}"><b>${done}/${need.length}</b></span><div class="grow"><div class="ft">Set up Owestar</div><div class="muted">${done ? 'Nice. Keep going, it takes a minute.' : 'Everything here is yours. Nothing is made up.'}</div></div>
      <button class="iconbtn" data-a="setuphide" aria-label="Hide setup">${ms('close', 18)}</button></div>
    ${done || !S.settings.demoSeen ? '' : `<button class="demobtn" data-a="demostart"><span class="dbic">${ms('play_circle', 26)}</span><span class="grow"><b>Watch the one-minute demo</b><span>Made-up friends and money. Nothing is saved.</span></span>${ms('arrow_forward', 18)}</button>`}
    <ol class="setup-list">${items.map(x => `<li class="${x.done ? 'done' : x === next ? 'next' : ''}"><button data-a="${x.a}" ${x.done ? 'tabindex="-1"' : ''}>${ms(x.done ? 'check_circle' : x.ic, 20)}<span class="grow"><b>${x.t}${x.optional ? ' <small>optional</small>' : ''}</b><span>${x.s}</span></span>${x.done ? '' : ms('arrow_forward', 16)}</button></li>`).join('')}</ol>
    ${done ? `<button class="lnk" data-a="demostart" style="margin-top:8px">${ms('play_circle', 16)} Watch the demo again</button>` : ''}</section>`;
}
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-a]'); if (!t) return; const a = t.dataset.a;
  const stop = () => { e.stopPropagation(); e.preventDefault(); };
  if (a === 'demostart') { stop(); demoStart(false); }
  else if (a === 'setuphide') { stop(); S.settings.setupHidden = true; save(); render(); say('Setup hidden. It’s in Settings if you want it back.', () => { S.settings.setupHidden = false; save(); render(); }); }
  else if (a === 'setupshow') { stop(); S.settings.setupHidden = false; save(); go({ v: 'home' }); }
  else if (a === 'setupname') { stop(); go({ v: 'settings' }); setTimeout(() => { const f = document.getElementById('s-myname'); if (f) { f.scrollIntoView({ block: 'center' }); f.focus(); f.select(); } }, 350); }
  else if (a === 'setupbills') { stop(); go({ v: 'rent' }); }
  else if (a === 'setupremind') { stop(); if (typeof maybeAskNotifications === 'function') { S.settings.notify = S.settings.notify || {}; S.settings.notify.asked = false; maybeAskNotifications(); } else go({ v: 'settings' }); }
  else if (a === 'setupsync') { stop(); if (typeof codeModal === 'function') { modal = { kind: 'html', html: () => codeModal('') }; render(); } else go({ v: 'settings' }); }
  else if (a === 'setuppro') { stop(); go({ v: 'pro' }); }
  else if (a === 'samplekeep') { stop(); S.settings.sampleKept = true; save(); render(); }
  else if (a === 'sampleremove') { stop();
    const before = JSON.stringify({ g: S.groups, f: S.friends, b: S.bills });
    const gone = new Set(['lake', 'flat']);
    S.groups = S.groups.filter(g => !gone.has(g.id)); S.friends = S.friends.filter(f => !/^f_(sam|alex|priya|jordan)$/.test(f.id)); S.bills = (S.bills || []).filter(b => !gone.has(b.g));
    if (S.tomb) gone.forEach(id => S.tomb[id] = Date.now());
    save(); go({ v: 'home' });
    say('Sample data removed', () => { const o = JSON.parse(before); S.groups = o.g; S.friends = o.f; S.bills = o.b; if (S.tomb) gone.forEach(id => delete S.tomb[id]); save(); render(); }, { icon: 'delete' }); }
}, true);
