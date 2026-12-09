/* Messages, nicer: emoji reactions, swipe left to reply, swipe right to see every message's time.
   Reactions travel like everything else in a chat: end-to-end encrypted, as a small 'react' message that points at
   another message. One reaction per person per message; tapping yours again takes it back. */

const REACTS = ['❤️', '😂', '👍', '😮', '😢', '🙏'];
if (!META.includes('react')) META.push('react');

// ----- receiving -----
{ const _am = applyMeta; applyMeta = function (c, r, p, quiet) {
    if (p.k !== 'react') return _am.apply(this, arguments);
    const tgt = c.msgs.find(x => x.id === p.to);
    if (!tgt) return _am.apply(this, arguments);                     // waits until the message arrives
    tgt.reacts = tgt.reacts || {}; tgt.reactTs = tgt.reactTs || {};
    if ((tgt.reactTs[r.dev] || 0) > r.ts) return;
    tgt.reactTs[r.dev] = r.ts;
    const e = REACTS.includes(p.e) ? p.e : ''; if (e) tgt.reacts[r.dev] = e; else delete tgt.reacts[r.dev];
    if (!quiet && e && tgt.mine && r.dev !== S.devId && !(S.myDevs || []).includes(r.dev) && !c.muted && S.settings.notify && S.settings.notify.messages !== false)
      try { notify(c.name, `${p.n || 'Someone'} reacted ${e} to “${snippet(tgt).slice(0, 60)}”`, { v: 'chat', c: c.id }, 'chat-' + c.id); } catch (x) {}
  }; }

// ----- sending -----
function reactTo(c, m, e) {
  if (!c || !m || m.state === 'sending') return;
  m.reacts = m.reacts || {}; m.reactTs = m.reactTs || {};
  const next = m.reacts[S.devId] === e ? '' : e;
  if (next) m.reacts[S.devId] = next; else delete m.reacts[S.devId];
  m.reactTs[S.devId] = Date.now();
  if (typeof haptic === 'function') haptic(next ? 'success' : 'select');
  sendChat(c, { k: 'react', to: m.id, e: next });
  RX.pop = m.id + ':' + next;
}
const RX = { bar: null, pop: '' };

// The reaction bar: long-press a message on a phone, or the smiley next to it on a computer.
function reactBar(c, m, anchor) {
  reactBarClose();
  const mine = (m.reacts || {})[S.devId];
  const el = document.createElement('div'); el.className = 'rxbar'; el.setAttribute('role', 'menu'); el.setAttribute('aria-label', 'React');
  el.innerHTML = REACTS.map(e => `<button role="menuitem" data-rx="${e}" class="${mine === e ? 'on' : ''}" aria-label="React ${e}">${e}</button>`).join('') + `<button class="rxmore" data-rxmore aria-label="More actions">${ms('more_horiz', 18)}</button>`;
  document.body.appendChild(el);
  const r = anchor.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  let x = m.mine ? r.right - w : r.left, y = r.top - h - 8; if (y < 8) y = r.bottom + 8;
  x = Math.max(8, Math.min(innerWidth - w - 8, x));
  el.style.left = x + 'px'; el.style.top = y + 'px';
  RX.bar = { el, c, m };
  el.addEventListener('click', ev => { ev.stopPropagation(); const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.rxmore != null) { reactBarClose(); chatClick('msgmenu', { dataset: { id: m.id } }); render(); return; }
    reactTo(c, m, b.dataset.rx); reactBarClose(); });
  if (typeof haptic === 'function') haptic('heavy');
}
function reactBarClose() { if (RX.bar) { const el = RX.bar.el; el.classList.add('out'); setTimeout(() => el.remove(), 160); RX.bar = null; } }
document.addEventListener('pointerdown', e => { if (RX.bar && !e.target.closest('.rxbar')) reactBarClose(); }, true);
addEventListener('keydown', e => { if (e.key === 'Escape' && RX.bar) reactBarClose(); });
addEventListener('resize', reactBarClose);

// The long-press menu gets the reactions at the top too
{ const _cc = chatClick; chatClick = function (a, t) {
    const out = _cc.apply(this, arguments);
    if (a === 'msgmenu' && sheet && route.v === 'chat') {
      const c = chatById(route.c), m = c && c.msgs.find(x => x.id === t.dataset.id);
      if (m && m.state !== 'sending' && m.p.k !== 'system') { const mine = (m.reacts || {})[S.devId]; sheet.head = `<div class="rxsheet">${REACTS.map(e => `<button data-a="rxpick" data-id="${m.id}" data-e="${e}" class="${mine === e ? 'on' : ''}" aria-label="React ${e}">${e}</button>`).join('')}</div>`; }
    }
    return out;
  }; }

// ----- drawing: reaction chips, the smiley button, and the times revealed by swiping right -----
function chatDecorate() {
  if (route.v !== 'chat') return;
  const c = chatById(route.c), box = document.getElementById('cmsgs'); if (!c || !box) return;
  box.querySelectorAll('.bub-row[data-id]').forEach(row => {
    const m = c.msgs.find(x => x.id === row.dataset.id); if (!m) return;
    const line = row.querySelector('.bub-line'); if (!line) return;
    if (!row.querySelector('.bub-swtime')) row.insertAdjacentHTML('afterbegin', `<span class="bub-swtime" aria-hidden="true">${timeOf(m.ts)}</span>`);
    const acts = line.querySelector('.bub-acts');
    if (acts && !acts.querySelector('.rxbtn') && m.state !== 'sending') acts.insertAdjacentHTML('afterbegin', `<button class="rxbtn" data-a="rxopen" data-id="${m.id}" aria-label="React" title="React">${ms('add_reaction', 16)}</button>`);
    if (!row.querySelector('.bub-swreply')) line.insertAdjacentHTML('beforeend', `<span class="bub-swreply" aria-hidden="true">${ms('reply', 18)}</span>`);
    row.querySelector('.rxchips')?.remove();
    const rs = Object.entries(m.reacts || {}); if (!rs.length) return;
    const by = {}; rs.forEach(([d, e]) => (by[e] = by[e] || []).push(d === S.devId || (S.myDevs || []).includes(d) ? 'You' : c.devNames[d] || 'Someone'));
    const mineE = (m.reacts || {})[S.devId];
    const chips = Object.entries(by).sort((a, b) => b[1].length - a[1].length).map(([e, who]) => `<button class="rxchip ${e === mineE ? 'on' : ''} ${RX.pop === m.id + ':' + e ? 'pop' : ''}" data-a="rxpick" data-id="${m.id}" data-e="${e}" title="${esc(who.join(', '))}" aria-label="${esc(who.join(', '))} reacted ${e}">${e}${who.length > 1 ? `<span>${who.length}</span>` : ''}</button>`).join('');
    line.insertAdjacentHTML('afterend', `<div class="rxchips">${chips}</div>`);
  });
  RX.pop = '';
}
{ const _r = render; render = function () { const out = _r.apply(this, arguments); try { chatDecorate(); } catch (e) {} return out; }; }

document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-a]'); if (!t) return;
  if (t.dataset.a === 'rxopen') { e.stopPropagation(); e.preventDefault(); const c = chatById(route.c), m = c && c.msgs.find(x => x.id === t.dataset.id); if (m) reactBar(c, m, t.closest('.bub-line').firstElementChild); }
  if (t.dataset.a === 'rxpick') { e.stopPropagation(); e.preventDefault(); const c = chatById(route.c), m = c && c.msgs.find(x => x.id === t.dataset.id); sheet = null; if (m) reactTo(c, m, t.dataset.e); render(); }
}, true);

// ----- gestures -----
// Long-press (touch) shows the reaction bar. Swipe a message left to reply to it. Swipe right to see the times.
const SWX = { s: null };
document.addEventListener('pointerdown', e => {
  if (route.v !== 'chat' || e.button > 0) return;
  const row = e.target.closest && e.target.closest('#cmsgs .bub-row[data-id]'); if (!row || e.target.closest('button, a, input, textarea, .voice, [data-peek]')) return;
  const c = chatById(route.c), m = c && c.msgs.find(x => x.id === row.dataset.id); if (!m) return;
  SWX.s = { row, c, m, x0: e.clientX, y0: e.clientY, dx: 0, mode: '', id: e.pointerId, touch: e.pointerType !== 'mouse',
    lp: e.pointerType !== 'mouse' ? setTimeout(() => { if (SWX.s && !SWX.s.mode) { SWX.s.mode = 'lp'; const bub = row.querySelector('.bub-line > :first-child'); if (bub) reactBar(c, m, bub); } }, 430) : null };
}, true);
document.addEventListener('pointermove', e => {
  const s = SWX.s; if (!s || e.pointerId !== s.id) return;
  const dx = e.clientX - s.x0, dy = e.clientY - s.y0;
  if (!s.mode) {
    if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { clearTimeout(s.lp); SWX.s = null; return; }     // it's a scroll
    if (Math.abs(dx) < 12) return;
    clearTimeout(s.lp); s.mode = dx < 0 ? 'reply' : 'times';
    if (s.mode === 'times') document.getElementById('cmsgs').classList.add('swtimes');
    else s.row.classList.add('swreply');
    try { s.row.setPointerCapture(e.pointerId); } catch (x) {}
    document.getSelection && document.getSelection().removeAllRanges();
  }
  if (s.mode === 'lp') return;
  e.preventDefault();
  if (s.mode === 'reply') {
    const d = Math.max(-96, Math.min(0, dx)), eased = d > -64 ? d : -64 + (d + 64) * .35;
    s.row.style.setProperty('--sx', eased + 'px');
    const armed = d <= -60; if (armed !== s.armed) { s.armed = armed; s.row.classList.toggle('armed', armed); if (armed && typeof haptic === 'function') haptic('select'); }
  } else {
    const d = Math.max(0, Math.min(110, dx)), eased = d < 64 ? d : 64 + (d - 64) * .3;
    document.getElementById('cmsgs').style.setProperty('--tx', eased + 'px');
  }
  s.dx = dx;
}, { passive: false });
function swEnd(e) {
  const s = SWX.s; if (!s || (e && e.pointerId !== s.id)) return; SWX.s = null; clearTimeout(s.lp);
  const box = document.getElementById('cmsgs');
  if (s.mode === 'reply') {
    s.row.classList.add('swback'); s.row.style.setProperty('--sx', '0px');
    setTimeout(() => { s.row.classList.remove('swreply', 'swback', 'armed'); }, 260);
    if (s.armed) { delete EDIT[s.c.id]; REPLY[s.c.id] = s.m.id; if (typeof haptic === 'function') haptic('success'); render(); setTimeout(() => document.getElementById('cm')?.focus(), 40); }
  } else if (s.mode === 'times' && box) {
    box.classList.add('swback'); box.style.setProperty('--tx', '0px');
    setTimeout(() => box.classList.remove('swtimes', 'swback'), 280);
  }
  if (s.mode) { const kill = ev => { ev.stopPropagation(); ev.preventDefault(); }; addEventListener('click', kill, { capture: true, once: true }); setTimeout(() => removeEventListener('click', kill, true), 60); }
}
document.addEventListener('pointerup', swEnd, true);
document.addEventListener('pointercancel', swEnd, true);


/* ---------- Profile photos ----------
   Your photo is a small square picture kept on this device. Each chat you're in gets a copy, sealed like any message, so friends see it
   next to your name. Photos from friends are stored by name in S.pics. */
function picOf(n) {
  const k = String(n || '').trim().toLowerCase(); if (!k) return '';
  if (k === 'you' || (myName() && k === myName().toLowerCase())) return S.me.photo || '';
  const f = typeof friendByName === 'function' && friendByName(n); if (f && f.photo) return f.photo;
  return (S.pics && S.pics[k]) || '';
}
function setPic(name, ph) {
  const k = String(name || '').trim().toLowerCase(); if (!k || typeof ph !== 'string') return;
  S.pics = S.pics || {};
  if (!ph) delete S.pics[k]; else if (/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(ph) && ph.length < 60000) S.pics[k] = ph; else return;
  save(); if (route.v === 'chat') render();
}
async function squarePhoto(file, size) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const s = Math.min(img.naturalWidth, img.naturalHeight), cv = document.createElement('canvas'); cv.width = cv.height = size;
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
    return cv.toDataURL('image/jpeg', .76);
  } finally { URL.revokeObjectURL(url); }
}
async function setMyPhoto(file) {
  if (!file || !/^image\//.test(file.type || 'image/')) return say('That file isn\u2019t a picture.');
  try { S.me.photo = await squarePhoto(file, 192); S.me.phv = Date.now(); save(); S.chats.forEach(c => { c.sentPh = 0; sendProfile(c); }); render(); say('Profile photo updated.'); }
  catch (e) { say('Couldn\u2019t read that picture. Try another one.'); }
}
function removeMyPhoto() { S.me.photo = ''; S.me.phv = Date.now(); save(); S.chats.forEach(c => { c.sentPh = 0; sendProfile(c, true); }); render(); }
function sendProfile(c, force) {
  if (!c || (!S.me.photo && !force) || !myName()) return;                       // chat messages carry your name, so a photo needs one
  if (c.sentPh === S.me.phv && !force) return; c.sentPh = S.me.phv || 1;
  sendChat(c, { k: 'profile', ph: S.me.photo || '' });
}
