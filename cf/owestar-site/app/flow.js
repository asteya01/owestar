/* Flow: the smoothness layer on top of motion.js.
   - screens arrive in a quick cascade (cards and rows rise one after another, never longer than half a second)
   - big money amounts count up to their value the first time you see them and glide when they change
   - every press springs back (buttons, rows, cards, chips), and cards lift a hair under the pointer
   - new things settle in: toasts, added rows, filled progress bars
   - Settings > "Smooth motion" switches the extras off (Calm); the system "reduce motion" setting always wins. */
const FLOWS = 'cubic-bezier(.22,1.25,.36,1)', FLOWE = 'cubic-bezier(.2,.9,.25,1)';
const calm = () => REDUCE() || (S.settings && S.settings.calm === true);
const flowSeen = new Set();
let flowGo = false, flowRoute = '';

// a screen change: remember it so the next render cascades in
{ const _g = go; go = function (r) { flowGo = true; return _g.apply(this, arguments); }; }

function flowCascade() {
  const body = app.querySelector('.body'); if (!body || calm()) return;
  const kids = [...body.querySelectorAll('.content > *')].slice(0, 12);
  kids.forEach((el, i) => {
    if (el.matches('.hbanner,.modal,.sheet,.toast')) return;
    el.animate([{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], { duration: 340, delay: 40 + i * 32, easing: FLOWE, fill: 'backwards' });
  });
  // rows inside the first cards follow their card
  let n = 0;
  body.querySelectorAll('.content .card .lrow, .content .card .ex, .content .card > .setrow').forEach(el => {
    if (n >= 14) return; const d = 120 + n * 26; n++;
    el.animate([{ opacity: 0, translate: '-6px 0' }, { opacity: 1, translate: '0 0' }], { duration: 300, delay: d, easing: FLOWE, fill: 'backwards' });
  });
}

// money counts up: "$1,284.50", "+$208", "−$12.00"
const MONEY = /^([+\-−]?)\$([\d,]+)(?:\.(\d{2}))?$/;
function flowCount() {
  if (calm()) return;
  app.querySelectorAll('.bigm,[data-count]').forEach((el, i) => {
    if (el.children.length) return;
    const t = el.textContent.trim(), m = t.match(MONEY); if (!m) return;
    const key = (route && route.v) + ':' + (route && (route.g || route.f || '')) + ':' + i, to = parseFloat(m[2].replace(/,/g, '') + '.' + (m[3] || '00'));
    const prev = flowSeen.has(key) ? flowVals[key] : 0; flowVals[key] = to; flowSeen.add(key);
    if (prev === to || el.dataset.counted === t) return;
    el.dataset.counted = t;
    const dec = m[3] != null, start = performance.now(), dur = Math.min(900, 380 + Math.abs(to - prev) * .4);
    const fmt = v => m[1] + '$' + (dec ? v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(v).toLocaleString('en-US'));
    const step = now => {
      if (!el.isConnected) return; const k = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - k, 4);
      el.textContent = k >= 1 ? t : fmt(prev + (to - prev) * e); if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
const flowVals = {};

// new rows settle in: anything that wasn't in the list before the redraw
let flowRows = new Set();
function flowNew() {
  const rows = [...app.querySelectorAll('.content .lrow[data-id],.content .ex[data-id]')];
  const now = new Set(rows.map(r => (route && route.v) + r.dataset.id));
  if (!calm() && flowRoute === (route && route.v) + (route && route.g || '') && flowRows.size) rows.forEach(r => {
    const k = (route && route.v) + r.dataset.id; if (flowRows.has(k)) return;
    r.animate([{ opacity: 0, scale: '.96', translate: '0 -8px' }, { opacity: 1, scale: '1', translate: '0 0' }], { duration: 420, easing: FLOWS });
  });
  flowRows = now; flowRoute = (route && route.v) + (route && route.g || '');
}

{
  const _r = render;
  render = function () {
    const r = _r.apply(this, arguments);
    try {
      const go1 = flowGo; flowGo = false;
      flowNew(); flowCount();
      if (go1) flowCascade();
    } catch (e) { /* never block a render */ }
    return r;
  };
}

// presses spring back instead of snapping
const PRESS = 'button:not(.toggle):not(.slideind),.lrow[data-a],.ex[data-a],.card[data-a],.chip,.tile,.qa,[role=button]';
document.addEventListener('pointerup', e => {
  if (calm()) return; const t = e.target.closest && e.target.closest(PRESS); if (!t || t.disabled) return;
  try { t.animate([{ scale: '.955' }, { scale: '1.012', offset: .55 }, { scale: '1' }], { duration: 340, easing: FLOWE }); } catch (x) { /* old browser */ }
}, true);

// toasts and checkmarks: a little bounce when something goes right
{
  const _s = say;
  say = function () {
    const r = _s.apply(this, arguments);
    try { if (!calm()) requestAnimationFrame(() => { const t = document.querySelector('.toast i,.toast .ms,.toast svg'); if (t) t.animate([{ scale: '.4', rotate: '-25deg' }, { scale: '1.18', rotate: '6deg', offset: .6 }, { scale: '1', rotate: '0deg' }], { duration: 480, easing: FLOWS }); }); } catch (e) { /* ignore */ }
    return r;
  };
}

// Settings: Smooth motion on/off
if (typeof settingsScreen === 'function') {
  const _ss = settingsScreen;
  settingsScreen = function () {
    let h = _ss();
    const on = S.settings.calm !== true;
    const row = `<div class="setrow"><div class="si" style="--c:#7A5AF8">${ms('bolt')}</div><div class="grow"><div class="st">Smooth motion</div><div class="sd">Screens glide in, numbers count up and buttons spring back. Turn off for a calmer, still app.</div></div><button class="toggle" data-a="calmtoggle" aria-pressed="${on}" aria-label="Smooth motion"><i></i></button></div>`;
    const i = h.indexOf('<div class="sec">', h.indexOf('<div class="sec">Appearance</div>') + 10);
    const j = i > 0 ? h.lastIndexOf('</div>', i) : -1;
    return j > 0 ? h.slice(0, j) + row + h.slice(j) : h;
  };
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-a=calmtoggle]'); if (!t) return; e.stopPropagation(); S.settings.calm = S.settings.calm !== true; save(); document.documentElement.classList.toggle('calm', S.settings.calm); render(); }, true);
try { document.documentElement.classList.toggle('calm', S.settings && S.settings.calm === true); } catch (e) { /* first run */ }
