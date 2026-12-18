/* Juice: the "feels alive" layer after flow.js. Everything here runs on the compositor (transform, opacity, translate, scale),
   so it keeps pace with whatever the screen can do: 60, 120, 240 or 360 Hz. Nothing animates layout.
   - lists reflow: when a row is added, removed or reordered, the others glide to their new place (FLIP)
   - taps ripple out from your finger or pointer, and cards and buttons glow where the pointer is
   - something finished: a burst of confetti when you settle up or square a group, a spark burst for saves and adds
   - tabs pop when chosen, long screens reveal their cards as you scroll, the header lifts when you scroll
   Smooth motion off (Settings) or the system's reduce-motion setting turns all of it off. */
const JSP = SPRING_SOFT, JSE = 'cubic-bezier(.2,.9,.25,1)';

// ---------- lists glide to their new places ----------
let juiceSnap = null, juiceKey = '';
const rowKeys = () => { const seen = {}; return [...app.querySelectorAll('.content .lrow[data-id],.content .ex[data-id]')].map(r => { const id = r.dataset.id; seen[id] = (seen[id] || 0) + 1; return [id + '#' + seen[id], r]; }); };
function juiceBefore() { juiceSnap = {}; juiceKey = (route && route.v) + '|' + (route && (route.g || route.f || route.c) || ''); rowKeys().forEach(([k, r]) => { const b = r.getBoundingClientRect(); juiceSnap[k] = b.top; }); }
function juiceAfter(wasGo) {
  if (!juiceSnap || wasGo || calm()) return;
  const now = (route && route.v) + '|' + (route && (route.g || route.f || route.c) || ''); if (now !== juiceKey) return;
  const pairs = rowKeys().filter(([k]) => k in juiceSnap).map(([k, r]) => [r, juiceSnap[k] - r.getBoundingClientRect().top]);
  if (pairs.length < 2) return;
  const ds = pairs.map(p => p[1]).sort((a, b) => a - b), med = ds[Math.floor(ds.length / 2)];   // a whole-page shift (scroll) isn't a reorder
  pairs.forEach(([r, d]) => { const dy = d - med; if (Math.abs(dy) < 3 || Math.abs(dy) > 700) return; r.animate([{ translate: `0 ${dy}px` }, { translate: '0 0' }], { duration: 460, easing: JSP }); });
}

// ---------- header lifts as you scroll ----------
let lifted = false;
document.addEventListener('scroll', e => {
  const t = e.target; if (!t || !t.classList || !t.classList.contains('body')) return;
  const up = t.scrollTop > 6; if (up === lifted) return; lifted = up; const bar = app.querySelector('.bar'); if (bar) bar.classList.toggle('lifted', up);
}, true);

// ---------- cards below the fold reveal as they arrive ----------
let revealIO = null;
function juiceReveal() {
  if (calm() || !('IntersectionObserver' in window)) return;
  if (!revealIO) revealIO = new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return; const el = en.target; revealIO.unobserve(el); el.style.opacity = '';
    el.animate([{ opacity: 0, translate: '0 22px', scale: '.985' }, { opacity: 1, translate: '0 0', scale: '1' }], { duration: 520, easing: JSP });
  }), { root: null, threshold: .08 });
  const h = innerHeight;
  [...app.querySelectorAll('.body .content > *')].slice(0, 30).forEach(el => {
    if (el.dataset.rv) return; const r = el.getBoundingClientRect();
    if (r.top < h * 1.02 || r.height < 24) return;           // already on screen
    el.dataset.rv = '1'; el.style.opacity = '0'; revealIO.observe(el);
    setTimeout(() => { if (el.style.opacity === '0') el.style.opacity = ''; }, 2500);   // never leave anything hidden
  });
}

// ---------- ripples and glow (drawn on overlays, so the buttons themselves are never touched) ----------
const RIP = 'button:not(.toggle):not(.slideind):not(.icon),.qa,.tile,.lrow[data-a],.ex[data-a],.card[data-a],.chip,[role=button]';
const overlay = (b, r, cls) => { const w = document.createElement('div'); w.className = cls; w.setAttribute('aria-hidden', 'true'); w.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px;border-radius:${r}`; (document.getElementById('app') && document.getElementById('app').classList.contains('quiet') ? document.body : document.body).appendChild(w); return w; };
document.addEventListener('pointerdown', e => {
  if (calm() || e.button) return; const t = e.target.closest && e.target.closest(RIP); if (!t || t.disabled || t.closest('#pipchat,.leavewrap')) return;
  const b = t.getBoundingClientRect(); if (b.width < 20 || b.height < 20 || b.width > 900) return;
  const w = overlay(b, getComputedStyle(t).borderRadius, 'fxrip'), c = document.createElement('b'), d = Math.max(b.width, b.height) * 2.2;
  c.style.cssText = `left:${e.clientX - b.left - d / 2}px;top:${e.clientY - b.top - d / 2}px;width:${d}px;height:${d}px`; w.appendChild(c);
  c.animate([{ scale: '0', opacity: .55 }, { scale: '1', opacity: 0 }], { duration: 620, easing: JSE }).finished.then(() => w.remove(), () => w.remove());
  setTimeout(() => w.remove(), 900);
}, true);
const GLOW = '.card[data-a],.qa,.tile,.gbtn.pro,.lrow[data-a],.ex[data-a]';
let glowT = null, glowEl = null, glowRaf = 0, gx = 0, gy = 0;
function glowOff() { glowT = null; if (glowEl) glowEl.style.opacity = '0'; }
document.addEventListener('pointermove', e => {
  if (calm() || e.pointerType === 'touch') return; const t = e.target.closest && e.target.closest(GLOW);
  if (!t) { if (glowT) glowOff(); return; }
  gx = e.clientX; gy = e.clientY; glowT = t;
  if (!glowRaf) glowRaf = requestAnimationFrame(() => {
    glowRaf = 0; if (!glowT || !glowT.isConnected) return glowOff();
    const b = glowT.getBoundingClientRect(); if (!glowEl || !glowEl.isConnected) { glowEl = document.createElement('div'); glowEl.className = 'fxglow'; glowEl.setAttribute('aria-hidden', 'true'); document.body.appendChild(glowEl); }
    glowEl.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px;border-radius:${glowT.__br || (glowT.__br = getComputedStyle(glowT).borderRadius)};opacity:1;--mx:${gx - b.left}px;--my:${gy - b.top}px`;
  });
}, { passive: true });
document.addEventListener('pointerleave', glowOff, true); addEventListener('blur', glowOff);

// ---------- confetti and sparks ----------
function burst(kind, x, y) {
  if (calm()) return;
  const cv = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:99990'; document.body.appendChild(cv);
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const cols = ['#8A55FC', '#4DA8FE', '#5E43C8', '#16794A', '#F5B83D', '#FFFFFF'];
  const big = kind === 'confetti', n = big ? 90 : 26, ox = x == null ? W / 2 : x, oy = y == null ? (big ? H * .38 : H * .5) : y;
  const ps = Array.from({ length: n }, () => { const a = big ? (-Math.PI / 2 + (Math.random() - .5) * 2.2) : Math.random() * Math.PI * 2, v = (big ? 7 + Math.random() * 9 : 2 + Math.random() * 4.5);
    return { x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: big ? 3 + Math.random() * 4 : 1.6 + Math.random() * 2.4, rot: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[(Math.random() * cols.length) | 0], life: 1, sq: big && Math.random() > .4 }; });
  let last = performance.now();
  const step = now => {
    const dt = Math.min(2.2, (now - last) / 16.667); last = now; g.clearRect(0, 0, W, H); let alive = 0;
    ps.forEach(p => {
      p.vy += (big ? .28 : .12) * dt; p.vx *= Math.pow(big ? .985 : .96, dt); p.vy *= Math.pow(big ? .99 : .96, dt); p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= (big ? .0085 : .03) * dt;
      if (p.life <= 0 || p.y > H + 20) return; alive++;
      g.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6)); g.fillStyle = p.c; g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
      if (p.sq) g.fillRect(-p.r, -p.r * .5, p.r * 2, p.r); else { g.beginPath(); g.arc(0, 0, p.r, 0, 6.3); g.fill(); } g.restore();
    });
    if (alive) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step); setTimeout(() => cv.remove(), 4500);
}
let lastPt = null; document.addEventListener('pointerdown', e => { lastPt = [e.clientX, e.clientY, Date.now()]; }, true);
{
  const _s = say;
  say = function (msg) {
    const r = _s.apply(this, arguments), m = String(msg || '');
    try {
      if (/couldn|can.t|fail|wrong|error|no |undo|removed|deleted/i.test(m)) return r;
      if (/(settled|you.re square|all square|everyone.s square|paid up|marked as paid|payment recorded)/i.test(m)) burst('confetti');
      else if (/(added|saved|recorded|paid)\b/i.test(m)) { const p = lastPt && Date.now() - lastPt[2] < 1200 ? lastPt : null; burst('spark', p && p[0], p && p[1]); }
    } catch (e) { /* ignore */ }
    return r;
  };
}
if (typeof squareMoment === 'function') { const _sq = squareMoment; squareMoment = function () { try { burst('confetti'); } catch (e) { /* ignore */ } return _sq.apply(this, arguments); }; }

// ---------- tabs pop ----------
function tabPop() {
  if (calm()) return;
  app.querySelectorAll('.tabs button[aria-pressed=true] .ms,.tabs button[aria-pressed=true] svg,.side [aria-current=page] .ms').forEach(i => i.animate([{ scale: '.7', translate: '0 3px' }, { scale: '1.22', translate: '0 -3px', offset: .55 }, { scale: '1', translate: '0 0' }], { duration: 480, easing: JSE }));
}

// ---------- wire it into render ----------
{
  let lastGo = false;
  const _g = go; go = function () { lastGo = true; return _g.apply(this, arguments); };
  const _r = render;
  render = function () {
    let snap = false; try { juiceBefore(); snap = true; } catch (e) { /* first paint */ }
    const wasGo = lastGo; lastGo = false;
    const r = _r.apply(this, arguments);
    try { if (snap) juiceAfter(wasGo); if (wasGo) { tabPop(); lifted = false; } juiceReveal(); } catch (e) { /* never block a render */ }
    return r;
  };
}
