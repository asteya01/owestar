/* Motion and touch. One layer for every version of Owestar:
   - haptics on phones (Android vibration patterns; the iOS system switch tick on iPhone)
   - screen transitions: iOS push/pop, Material shared axis on Android, a quiet fade-and-rise on the laptop
   - selection that slides: tab bars, top tabs and segmented controls morph from the old choice to the new one
   - bars that grow from where they were instead of jumping
   - sheets you can swipe down to close
   Everything respects "reduce motion", and haptics can be switched off in Settings. */

const REDUCE = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const TOUCH = matchMedia('(pointer: coarse)').matches;
const IS_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || window.__PLAT === 'ios';
const IS_AND = /Android/.test(navigator.userAgent) || window.__PLAT === 'android';
// Real springs: a physical curve (small overshoot, then it settles) sampled into CSS linear(). Browsers without linear() get the old bezier.
const LIN_OK = (() => { try { return CSS.supports('transition-timing-function', 'linear(0,1)'); } catch (e) { return false; } })();
const SPRING = LIN_OK ? 'linear(0, 0.033 2.3%, 0.117 4.5%, 0.233 6.8%, 0.363 9.1%, 0.496 11.4%, 0.623 13.6%, 0.736 15.9%, 0.834 18.2%, 0.914 20.5%, 0.977 22.7%, 1.023 25%, 1.054 27.3%, 1.073 29.5%, 1.082 31.8%, 1.083 34.1%, 1.079 36.4%, 1.071 38.6%, 1.061 40.9%, 1.05 43.2%, 1.039 45.5%, 1.028 47.7%, 1.019 50%, 1.012 52.3%, 1.005 54.5%, 1.001 56.8%, 0.997 59.1%, 0.995 61.4%, 0.994 63.6%, 0.993 65.9%, 0.993 68.2%, 0.994 70.5%, 0.994 72.7%, 0.995 75%, 0.996 77.3%, 0.997 79.5%, 0.998 81.8%, 0.999 84.1%, 0.999 86.4%, 1 88.6%, 1 90.9%, 1 93.2%, 1 95.5%, 1.001 97.7%, 1)' : 'cubic-bezier(.22,1.25,.36,1)', SPRING_SOFT = LIN_OK ? 'linear(0, 0.023 2.3%, 0.081 4.5%, 0.162 6.8%, 0.255 9.1%, 0.352 11.4%, 0.449 13.6%, 0.54 15.9%, 0.624 18.2%, 0.7 20.5%, 0.765 22.7%, 0.822 25%, 0.869 27.3%, 0.908 29.5%, 0.939 31.8%, 0.964 34.1%, 0.982 36.4%, 0.996 38.6%, 1.006 40.9%, 1.013 43.2%, 1.017 45.5%, 1.019 47.7%, 1.02 50%, 1.02 52.3%, 1.018 54.5%, 1.017 56.8%, 1.015 59.1%, 1.013 61.4%, 1.011 63.6%, 1.009 65.9%, 1.008 68.2%, 1.006 70.5%, 1.005 72.7%, 1.004 75%, 1.003 77.3%, 1.002 79.5%, 1.001 81.8%, 1.001 84.1%, 1 86.4%, 1 88.6%, 1 90.9%, 1 93.2%, 1 95.5%, 1 97.7%, 1)' : 'cubic-bezier(.18,1.2,.3,1)', SETTLE = 'cubic-bezier(.2,.9,.25,1)', IOS_EASE = 'cubic-bezier(.32,.72,0,1)';

// ---------- haptics ----------
let lastHaptic = 0, iosSwitch = null;
const HAPTIC = { tap: [7], select: [5], success: [10, 70, 18], warn: [16, 90, 16], error: [28, 60, 28, 60, 28], heavy: [22], soft: [4] };
function iosTick() {
  if (!iosSwitch) {
    iosSwitch = document.createElement('label');
    iosSwitch.setAttribute('aria-hidden', 'true');
    iosSwitch.style.cssText = 'position:fixed;left:-100px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden';
    iosSwitch.innerHTML = '<input type="checkbox" switch tabindex="-1">';
    document.body.appendChild(iosSwitch);
  }
  iosSwitch.click();
}
function haptic(kind = 'tap') {
  if (!TOUCH || (S.settings && S.settings.haptics === false)) return;
  const now = Date.now(), strong = kind === 'success' || kind === 'warn' || kind === 'error' || kind === 'heavy'; if (!strong && now - lastHaptic < 30) return; lastHaptic = now;
  try {
    if (IS_IOS && !navigator.vibrate) { iosTick(); if (kind === 'success' || kind === 'warn') setTimeout(iosTick, 110); if (kind === 'error') { setTimeout(iosTick, 100); setTimeout(iosTick, 200); } }
    else if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(HAPTIC[kind] || HAPTIC.tap);
  } catch (e) { /* no haptics here */ }
}
// Haptics confirm state changes and decisions, never navigation, scrolling or idle taps:
// a soft tick when a choice flips (toggles, segmented choices, checkboxes), a warning before something is deleted,
// success when something is saved or settled, an error when it fails.
const WARN_ACTS = /(del|remove|stop|leave|unsend|lockoff|reset|erase)/i;
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('button,[data-a],.toggle'); if (!t) return;
  if (t.closest('.tabs,.ttabs,.side') || (t.dataset && t.dataset.a === 'nav')) return;                 // navigation: silent
  const a = t.dataset && t.dataset.a || '';
  if (t.classList.contains('danger') || t.classList.contains('dang') || WARN_ACTS.test(a)) haptic('warn');
  else if (t.classList.contains('toggle') || t.closest('.seg,.sws,.howgrid') || /^(type|style|mode|accent|plan|curpick|vote)$/.test(a)) haptic('select');
}, true);
document.addEventListener('change', e => { if (e.target.matches && e.target.matches('input[type=checkbox],input[type=radio],select')) haptic('select'); }, true);
// Good news feels good: wrap the toast so saves, payments and copies land with a success tap.
const _sayM = say;
say = function (msg, undo, opts) { const m = String(msg || ''); if (/(saved|added|paid|settled|square|confirmed|copied|sent|on\b|done|imported|synced|stopped|removed)/i.test(m) && !/couldn|can.t|fail|wrong|error|no /i.test(m)) haptic('success'); else if (/couldn|can.t|fail|wrong|error|invalid/i.test(m)) haptic('error'); return _sayM(msg, undo, opts); };
// The square is the biggest moment: a fuller pattern.
if (typeof squareMoment === 'function') { const _sq = squareMoment; squareMoment = function () { haptic('success'); setTimeout(() => haptic('heavy'), 420); return _sq.apply(this, arguments); }; }
if (typeof window.phoneBanner === 'function') { const _pb = window.phoneBanner; window.phoneBanner = function () { haptic('soft'); return _pb.apply(this, arguments); }; }
// iOS only applies :active styles when the page listens for touches.
document.addEventListener('touchstart', () => {}, { passive: true });

// ---------- screen transitions ----------
const NAV_TOP = new Set(['home', 'groups', 'friends', 'owe', 'total', 'rent', 'settings', 'welcome', 'insights', 'cal']);
const depth = r => !r ? 0 : NAV_TOP.has(r.v) || (r.v === 'chat' && !r.c) ? 0 : ['add', 'settle', 'scan', 'why', 'edit'].includes(r.v) ? 2 : 1;
const sameRoute = (a, b) => a && b && a.v === b.v && a.g === b.g && a.f === b.f && a.c === b.c && a.id === b.id;
let ghostNow = null;
const _goM = go;
go = function (r) {
  const from = route, oldBody = app.querySelector('.body');
  if (REDUCE() || !oldBody || !from || sameRoute(from, r) || document.hidden) return _goM(r);
  if (ghostNow) { ghostNow.remove(); ghostNow = null; }
  const ghost = oldBody.cloneNode(true), top = oldBody.scrollTop;
  ghost.querySelectorAll('[id],[data-a],[data-v],[data-id]').forEach(n => { n.removeAttribute('id'); n.removeAttribute('data-a'); n.removeAttribute('data-v'); n.removeAttribute('data-id'); });
  ghost.classList.add('navghost');
  ghost.removeAttribute('id'); ghost.classList.remove('enter'); ghost.setAttribute('aria-hidden', 'true'); ghost.inert = true;
  _goM(r);
  const nb = app.querySelector('.body'); if (!nb || !nb.parentElement) return;
  const W = typeof wide === 'function' && wide();
  const kind = depth(route) > depth(from) ? 'push' : depth(route) < depth(from) ? 'pop' : 'fade';
  ghost.style.cssText += `;position:absolute;left:${nb.offsetLeft}px;top:${nb.offsetTop}px;width:${nb.offsetWidth}px;height:${nb.offsetHeight}px;margin:0;pointer-events:none;overflow:hidden;background:var(--bg);z-index:${kind === 'pop' ? 3 : 1}`;
  nb.parentElement.appendChild(ghost); ghost.scrollTop = top; ghostNow = ghost;
  const prevZ = nb.style.zIndex, prevBg = nb.style.backgroundColor, solid = getComputedStyle(app).getPropertyValue('--bg').trim() || getComputedStyle(app).backgroundColor;
  nb.style.zIndex = kind === 'pop' ? 1 : 2;
  if (!W && kind !== 'fade') nb.style.backgroundColor = solid;   // the moving screen is opaque, like a real card
  const done = () => { if (ghost.isConnected) ghost.remove(); if (ghostNow === ghost) ghostNow = null; nb.style.zIndex = prevZ; nb.style.backgroundColor = prevBg; };
  const bar = !W && app.querySelector('.bar'); if (bar && kind !== 'fade') bar.animate([{ opacity: 0, transform: `translateX(${kind === 'push' ? 14 : -14}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: SETTLE });
  let a1, a2;
  if (W) {                                   // laptop: the old screen steps back, the new one rises
    a1 = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'ease-out', fill: 'forwards' });
    a2 = nb.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: SETTLE });
  } else if (kind === 'fade') {             // tab to tab: a calm cross-fade
    a1 = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out', fill: 'forwards' });
    a2 = nb.animate([{ opacity: 0, transform: 'scale(.99)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: SETTLE });
  } else if (IS_AND && !IS_IOS) {           // Material shared axis
    const s = kind === 'push' ? 1 : -1;
    a1 = ghost.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-s * 18}%)` }], { duration: 150, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
    a2 = nb.animate([{ opacity: 0, transform: `translateX(${s * 18}%)` }, { opacity: 1, transform: 'none' }], { duration: 250, delay: 40, easing: 'cubic-bezier(0,0,.2,1)', fill: 'backwards' });
  } else if (kind === 'push') {             // iOS push: the new screen slides over, the old one parallaxes back
    a1 = ghost.animate([{ transform: 'none', filter: 'brightness(1)' }, { transform: 'translateX(-28%)', filter: 'brightness(.92)' }], { duration: 340, easing: IOS_EASE, fill: 'forwards' });
    a2 = nb.animate([{ transform: 'translateX(100%)', boxShadow: '-10px 0 30px rgba(0,0,0,.12)' }, { transform: 'none', boxShadow: '-10px 0 30px rgba(0,0,0,0)' }], { duration: 340, easing: IOS_EASE });
  } else {                                  // iOS pop: the old screen slides away to the right
    a1 = ghost.animate([{ transform: 'none', boxShadow: '-10px 0 30px rgba(0,0,0,.12)' }, { transform: 'translateX(100%)', boxShadow: '-10px 0 30px rgba(0,0,0,0)' }], { duration: 300, easing: IOS_EASE, fill: 'forwards' });
    a2 = nb.animate([{ transform: 'translateX(-28%)', filter: 'brightness(.92)' }, { transform: 'none', filter: 'brightness(1)' }], { duration: 300, easing: IOS_EASE });
  }
  if (!W) nb.classList.remove('enter');      // the slide is the entrance; no double animation
  Promise.all([a1.finished, a2.finished]).then(done, done);
  setTimeout(done, 600);
};

// ---------- selection that slides, and bars that grow ----------
const SLIDERS = [['.howgrid', '.how[aria-checked=true]'], ['.tabs', 'button[aria-pressed=true]'], ['.ttabs', 'button[aria-current=page]'], ['.seg', 'button[aria-pressed=true]'], ['.sws', '[aria-pressed=true]']];
const MORPHS = ['.cbar i', '.bbar i', '.popt>i', '.budget .bbar i'];
function snapUI() {
  const s = { sliders: {}, widths: {}, route: route && route.v };
  SLIDERS.forEach(([c, a]) => app.querySelectorAll(c).forEach((el, i) => {
    const on = el.querySelector(a); if (!on) return;
    const r = on.getBoundingClientRect(), cr = el.getBoundingClientRect();
    s.sliders[c + i] = { x: r.left - cr.left, y: r.top - cr.top, w: r.width, h: r.height, cw: cr.width, idx: [...el.querySelectorAll(a.split('[')[0])].indexOf(on) };
  }));
  MORPHS.forEach(sel => app.querySelectorAll(sel).forEach((el, i) => { if (el.style.width) s.widths[sel + i] = el.style.width; }));
  return s;
}
function playUI(s) {
  if (REDUCE() || !s || s.route !== (route && route.v)) return;
  SLIDERS.forEach(([c, a]) => app.querySelectorAll(c).forEach((el, i) => {
    const old = s.sliders[c + i], on = el.querySelector(a); if (!old || !on) return;
    const idx = [...el.querySelectorAll(a.split('[')[0])].indexOf(on); if (idx === old.idx) return;
    const r = on.getBoundingClientRect(), cr = el.getBoundingClientRect(); if (Math.abs(cr.width - old.cw) > 4) return;
    const target = [on, on.querySelector('.ms,svg')].find(n => n && getComputedStyle(n).backgroundColor !== 'rgba(0, 0, 0, 0)');
    const underline = c === '.ttabs' && app.classList.contains('quiet');
    if (!target && !underline) return;
    const cs = target ? getComputedStyle(target) : null, tr = target ? target.getBoundingClientRect() : r;
    const ox = old.x + (tr.left - r.left), oy = old.y + (tr.top - r.top);
    const nx = tr.left - cr.left, ny = tr.top - cr.top;
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    const ind = document.createElement('i'); ind.className = 'slideind';
    ind.style.cssText = underline
      ? `position:absolute;left:0;top:0;height:2px;width:${r.width - 32}px;background:var(--t1);border-radius:2px;pointer-events:none;z-index:0`
      : `position:absolute;left:0;top:0;width:${tr.width}px;height:${tr.height}px;background:${cs.backgroundColor};border-radius:${cs.borderRadius};box-shadow:${cs.boxShadow};pointer-events:none;z-index:0`;
    el.insertBefore(ind, el.firstChild); on.classList.add('slide-hide');
    const uy = underline ? r.bottom - cr.top - 1 : 0, uoy = underline ? old.y + old.h - 1 : 0;
    const from = underline ? `translate(${old.x + 16}px,${uoy}px)` : `translate(${ox}px,${oy}px)`, to = underline ? `translate(${r.left - cr.left + 16}px,${uy}px)` : `translate(${nx}px,${ny}px)`;
    const dist = Math.abs((underline ? r.left - cr.left : nx) - (underline ? old.x : ox)), wNew = underline ? r.width - 32 : tr.width, wOld = underline ? old.w - 32 : (old.w * tr.width / Math.max(1, r.width));
    const stretch = Math.max(wNew, wOld) + dist * .35;
    const anim = ind.animate([
      { transform: from, width: wOld + 'px' },
      { transform: `translate(${((underline ? old.x + 16 : ox) + (underline ? r.left - cr.left + 16 : nx)) / 2 - (stretch - wNew) / 2}px,${underline ? uy : ny}px)`, width: stretch + 'px', offset: .45 },
      { transform: to, width: wNew + 'px' }], { duration: 300, easing: SPRING });
    const end = () => { ind.remove(); on.classList.remove('slide-hide'); };
    anim.finished.then(end, end);
  }));
  MORPHS.forEach(sel => app.querySelectorAll(sel).forEach((el, i) => {
    const was = s.widths[sel + i], now = el.style.width; if (!was || !now || was === now) return;
    el.animate([{ width: was }, { width: now }], { duration: 300, easing: SPRING });
  }));
}
const _renderM = render;
render = function () {
  let s = null; try { s = snapUI(); } catch (e) { /* first paint */ }
  // Pop-ups that were already open stay perfectly still through the redraw (typing never makes them blink);
  // one that just closed fades out instead of vanishing.
  const oldM = app.querySelector(':scope .modal:not(.leaving)'), oldS = app.querySelector(':scope .sheet:not(.leaving)');
  const leaving = [oldM, oldS].filter(Boolean).map(n => n.cloneNode(true));
  const r = _renderM.apply(this, arguments);
  try {
    const newM = app.querySelector('.modal:not(.leaving)'), newS = app.querySelector('.sheet:not(.leaving)');
    if (oldM && newM) newM.classList.add('steady');
    if (oldS && newS) newS.classList.add('steady');
    if (!REDUCE()) leaving.forEach(g => {
      const isM = g.classList.contains('modal'); if (isM ? newM : newS) return;
      g.querySelectorAll('[id],[data-a]').forEach(n => { n.removeAttribute('id'); n.removeAttribute('data-a'); });
      g.removeAttribute('data-a'); g.classList.add('leaving', 'steady'); g.setAttribute('aria-hidden', 'true'); g.inert = true;
      // outside the app, so the next redraw (the confirmation bar, say) can't cut the fade short
      const wrap = document.createElement('div'); wrap.className = app.className + ' leavewrap'; wrap.style.cssText = app.style.cssText; wrap.setAttribute('aria-hidden', 'true');
      wrap.appendChild(g); document.body.appendChild(wrap);
      const panel = g.querySelector('.mpanel,.panel');
      g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-out', fill: 'forwards' });
      if (panel) panel.animate([{ transform: 'none' }, { transform: isM ? 'translateY(6px) scale(.985)' : 'translateY(24px)' }], { duration: 180, easing: 'ease-out', fill: 'forwards' });
      setTimeout(() => wrap.remove(), 200);
    });
    playUI(s); bindSheetSwipe();
  } catch (e) { /* never block a render */ }
  return r;
};

// ---------- sheets you can swipe down ----------
function bindSheetSwipe() {
  if (!TOUCH) return;
  const p = app.querySelector('.sheet .panel'); if (!p || p.dataset.swipe) return; p.dataset.swipe = '1';
  let y0 = null, dy = 0, t0 = 0;
  p.addEventListener('pointerdown', e => { const sc = p.querySelector('.opts'); if (sc && sc.scrollTop > 0) return; y0 = e.clientY; dy = 0; t0 = Date.now(); });
  p.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); if (dy > 4) { p.style.transition = 'none'; p.style.transform = `translateY(${dy}px)`; p.parentElement.style.background = `rgba(0,0,0,${Math.max(0, .32 - dy / 900)})`; } });
  const up = () => {
    if (y0 == null) return; const v = dy / Math.max(1, Date.now() - t0); y0 = null;
    if (dy > 110 || (dy > 30 && v > .6)) { haptic('soft'); p.style.transition = `transform .28s ${IOS_EASE}`; p.style.transform = 'translateY(110%)'; setTimeout(() => { sheet = null; render(); }, 260); }
    else { p.style.transition = `transform .3s ${SPRING}`; p.style.transform = ''; p.parentElement.style.background = ''; }
  };
  p.addEventListener('pointerup', up); p.addEventListener('pointercancel', up);
}

// ---------- settings: haptics on/off (phones only) ----------
if (typeof settingsScreen === 'function') {
  const _ssM = settingsScreen;
  settingsScreen = function () {
    let h = _ssM();
    if (!TOUCH) return h;
    const on = S.settings.haptics !== false;
    const row = `<div class="setrow"><div class="si" style="--c:#475467">${ms('vibration')}</div><div class="grow"><div class="st">Haptic feedback</div><div class="sd">A light tap when you press, a little buzz when something’s done.</div></div><button class="toggle" data-a="haptoggle" aria-pressed="${on}" aria-label="Haptic feedback"><i></i></button></div>`;
    const i = h.indexOf('<div class="sec">', h.indexOf('<div class="sec">Appearance</div>') + 10);
    const j = i > 0 ? h.lastIndexOf('</div>', i) : -1;
    return j > 0 ? h.slice(0, j) + row + h.slice(j) : h;
  };
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-a=haptoggle]'); if (!t) return; e.stopPropagation(); S.settings.haptics = S.settings.haptics === false; save(); render(); if (S.settings.haptics) haptic('success'); }, true);
