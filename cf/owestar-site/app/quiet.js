/* Quiet motion and the signature moment. Screens arrive and settle; the hero number rolls; and when a payment
   brings someone to zero, the star draws itself: you're square. */

// Screens arrive with a short settle, only when you move between them (never on every redraw).
const _goQuiet = go;
go = function (r) {
  _goQuiet(r);
  const b = app.querySelector('.body');
  if (b && isQuiet()) { b.classList.add('enter'); setTimeout(() => b.isConnected && b.classList.remove('enter'), 800); }
  if (route.v === 'home') rollHero();
};
function rollHero() {
  const el = app.querySelector('.qhero[data-roll]'); if (!el) return;
  const html = el.innerHTML, m = html.match(/\d[\d,.  ]*/); if (!m) return;
  const intPart = m[0].replace(/[.,]\d{2}$/, ''), target = parseInt(intPart.replace(/\D/g, ''), 10); if (!(target > 9)) return;
  const sep = /,/.test(intPart) ? ',' : /\./.test(intPart) ? '.' : '';
  const fmt = v => sep ? String(v).replace(/\B(?=(\d{3})+(?!\d))/g, sep) : String(v);
  const t0 = performance.now(), dur = 600;
  const f = t => { if (!el.isConnected) return; const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4); el.innerHTML = html.replace(intPart, fmt(Math.round(target * e))); if (p < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
setTimeout(() => { if (route.v === 'home') rollHero(); }, 60);

// ---------- the square ----------
const friendNets = () => Object.fromEntries(S.friends.map(f => { try { return [f.id, friendBal(f).net]; } catch (e) { return [f.id, 0]; } }));
const settleCount = () => S.groups.reduce((n, g) => n + g.expenses.filter(e => e.settle).length, 0);
let SQ_PREV = null, SQ_N = 0;
setTimeout(() => { try { SQ_PREV = friendNets(); SQ_N = settleCount(); } catch (e) { /* ignore */ } }, 0);
const _saveQuiet = save;
save = function () {
  const r = _saveQuiet.apply(this, arguments);
  try {
    const now = friendNets(), n = settleCount();
    if (SQ_PREV && n > SQ_N) {
      const f = S.friends.find(x => SQ_PREV[x.id] && !now[x.id]);
      if (f) { const was = Math.abs(SQ_PREV[f.id]), g = S.groups.find(gr => gr.members.some(m => m.name.toLowerCase() === f.name.toLowerCase())) || S.groups[0], amt = formatMoney(was, g ? g.cur : '$'); setTimeout(() => squareMoment(f.name, amt), 250); }
    }
    SQ_PREV = now; SQ_N = n;
  } catch (e) { /* never block a save */ }
  return r;
};
function squareMoment(who, amount) {
  if (document.getElementById('square')) return;
  const el = document.createElement('div'); el.id = 'square'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="sq-in"><svg class="sq-star" viewBox="0 0 132 132" aria-hidden="true"><path d="M66 20v92" pathLength="60"/><path d="M26 43l80 46" pathLength="60"/><path d="M26 89l80-46" pathLength="60"/><circle cx="66" cy="66" r="10"/></svg>
    <div class="sq-t">${esc(VOICE.square(who, amount))}</div><div class="sq-s">${esc(VOICE.squareSub(amount))}</div><button class="gbtn pro sq-done">Done</button></div><div class="sq-owie">${typeof owieSVG === 'function' ? owieSVG() : ''}</div>`;
  document.body.appendChild(el);
  const close = () => { if (!el.isConnected) return; el.classList.add('out'); setTimeout(() => el.remove(), 360); };
  el.addEventListener('click', close); setTimeout(close, 5200);
}
