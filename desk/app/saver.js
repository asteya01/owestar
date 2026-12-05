/* Screen saver: a black night screen with a big clock, other time zones, a liquid glass bar showing how much of your
   bills are dealt with, and Owie (the owestar star) floating in a slow aurora. */

const ZONES_DEFAULT = ['Europe/London', 'Asia/Tokyo', 'America/New_York', 'Asia/Makassar'];
const homeZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } };
const zoneCity = z => (z.split('/').pop() || z).replace(/_/g, ' ').replace('Makassar', 'Bali');
const saverZones = () => (S.settings.saverZones || ZONES_DEFAULT).filter(z => z !== homeZone()).slice(0, 3);
const fmtT = (z, o) => new Intl.DateTimeFormat(LANG.code || undefined, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: z, ...o }).format(new Date());

// How much of what's been shared is dealt with: money already settled up, against what's settled plus what's still open.
function billsProgress() {
  let settled = 0, open = 0, today = 0, todayN = 0;
  const t0 = new Date(); t0.setHours(0, 0, 0, 0);
  S.groups.forEach(g => {
    g.expenses.forEach(e => { if (e.settle) settled += e.amount; else if (e.date >= t0) { today += e.amount; todayN++; } });
    try { settlePlan(g).forEach(t => { open += t.amount; }); } catch (e) { /* skip */ }
  });
  const pct = settled + open ? settled / (settled + open) : 1;
  return { pct, settled, open, today, todayN };
}

// Owie: an original character, a soft lilac star holding an owestar coin.
function owieSVG() {
  const pts = [], cx = 100, cy = 104;
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 40 : 74, a = -Math.PI / 2 + i * Math.PI / 5; pts.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1)); }
  return `<svg class="owie" viewBox="0 0 200 220" aria-hidden="true">
  <defs>
    <radialGradient id="ow-b" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#E4D6FA"/><stop offset=".45" stop-color="#B394DD"/><stop offset="1" stop-color="#7653A6"/></radialGradient>
    <radialGradient id="ow-c" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#FFF4C2"/><stop offset=".5" stop-color="#F6C453"/><stop offset="1" stop-color="#C98A1C"/></radialGradient>
    <radialGradient id="ow-glow"><stop offset="0" stop-color="#B49AD6" stop-opacity=".55"/><stop offset="1" stop-color="#B49AD6" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse class="ow-shadow" cx="100" cy="206" rx="46" ry="7" fill="#B49AD6" opacity=".22"/>
  <g class="ow-float">
    <circle cx="100" cy="104" r="98" fill="url(#ow-glow)"/>
    <g class="ow-body">
      <polygon points="${pts.join(' ')}" fill="url(#ow-b)" stroke="url(#ow-b)" stroke-width="26" stroke-linejoin="round"/>
      <ellipse cx="74" cy="66" rx="20" ry="11" fill="#fff" opacity=".35" transform="rotate(-28 74 66)"/>
      <circle cx="62" cy="50" r="4" fill="#fff" opacity=".6"/>
      <ellipse cx="68" cy="124" rx="10" ry="6" fill="#FF9EC4" opacity=".45"/><ellipse cx="132" cy="124" rx="10" ry="6" fill="#FF9EC4" opacity=".45"/>
      <g class="ow-eyes">
        <ellipse cx="82" cy="104" rx="11.5" ry="14" fill="#fff"/><ellipse cx="118" cy="104" rx="11.5" ry="14" fill="#fff"/>
        <g class="ow-pupils"><circle cx="83" cy="106" r="7.5" fill="#2B2638"/><circle cx="119" cy="106" r="7.5" fill="#2B2638"/>
        <circle cx="86" cy="102" r="2.6" fill="#fff"/><circle cx="122" cy="102" r="2.6" fill="#fff"/></g>
      </g>
      <path d="M90 128 Q100 138 110 128" fill="none" stroke="#2B2638" stroke-width="3.6" stroke-linecap="round"/>
      <path class="ow-arm" d="M150 132 q16 6 18 20" fill="none" stroke="#8E6CBC" stroke-width="9" stroke-linecap="round"/>
      <g class="ow-coin"><circle cx="166" cy="160" r="17" fill="url(#ow-c)" stroke="#B07A14" stroke-width="2"/><circle cx="166" cy="160" r="12" fill="none" stroke="#FFF1B8" stroke-opacity=".7" stroke-width="1.5"/><text x="166" y="166.5" text-anchor="middle" font-size="17" font-weight="700" fill="#9A6A10" font-family="DM Sans,system-ui">✳</text></g>
      <path class="ow-wave" d="M50 132 q-16 4 -22 -12" fill="none" stroke="#8E6CBC" stroke-width="9" stroke-linecap="round"/>
    </g>
  </g>
  <g class="ow-sparks" fill="#F1EDF7"><path d="M24 40 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z"/><path d="M178 52 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z"/><path d="M186 104 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6z"/></g>
</svg>`;
}

let SAVER = null;
function startSaver() {
  if (SAVER || (typeof LOCKED !== 'undefined' && LOCKED)) return;
  const el = document.createElement('div'); el.id = 'saver'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Screen saver. Press any key to return.');
  const stars = Array.from({ length: 70 }, () => `<i style="left:${(Math.random() * 100).toFixed(2)}%;top:${(Math.random() * 100).toFixed(2)}%;--d:${(2 + Math.random() * 5).toFixed(1)}s;--s:${(Math.random() * 2 + .6).toFixed(1)}px;animation-delay:-${(Math.random() * 6).toFixed(1)}s"></i>`).join('');
  el.innerHTML = `<div class="sv-aur a1"></div><div class="sv-aur a2"></div><div class="sv-aur a3"></div><div class="sv-stars">${stars}</div>
   <div class="sv-top"><span class="sv-brand"><b>✳</b>owestar</span><span class="sv-zone" id="sv-mode"></span></div>
   <div class="sv-main">
     <div class="sv-clockwrap"><div class="sv-zone" id="sv-home"></div><div class="sv-clock" id="sv-clock"></div><div class="sv-zone" id="sv-date"></div>
       <div class="sv-zones" id="sv-zones"></div></div>
     <div class="sv-owie">${owieSVG()}<div class="sv-say" id="sv-say"></div></div>
   </div>
   <div class="sv-billwrap"><div class="sv-billhd"><div><div class="sv-zone">Your bills</div><div class="sv-billt" id="sv-billt"></div></div><div class="sv-pct" id="sv-pct">0%</div></div>
     <div class="sv-bar"><div class="sv-fill" id="sv-fill"><svg class="sv-liquid" viewBox="0 0 1200 60" preserveAspectRatio="none"><path d="M0 22 Q75 8 150 22 T300 22 T450 22 T600 22 T750 22 T900 22 T1050 22 T1200 22 V60 H0Z"/></svg><span class="sv-bubbles"><i></i><i></i><i></i><i></i><i></i></span></div><div class="sv-shine"></div></div>
     <div class="sv-foot"><span id="sv-l"></span><span id="sv-r"></span></div></div>
   <div class="sv-hint">Move the mouse or press any key to come back</div>`;
  document.body.appendChild(el);
  const P = billsProgress(), M = c => formatMoney(c, (S.groups[0] && S.groups[0].cur) || '$');
  const pct = Math.round(P.pct * 100);
  el.querySelector('#sv-billt').textContent = pct >= 100 ? 'Everyone is square. Sleep easy.' : `${pct}% of your bills are dealt with`;
  el.querySelector('#sv-l').textContent = P.todayN ? `Today: ${plural(P.todayN, 'expense')} · ${M(P.today)}` : 'Nothing new today';
  el.querySelector('#sv-r').textContent = P.open ? `${M(P.open)} still to settle` : 'All settled up';
  const lines = pct >= 100 ? ['All square. Nice.', 'Nobody owes anybody.', 'Sweet dreams, no debts.'] : [pct ? `${pct}% squared up!` : 'Let’s square up!', 'Almost there…', 'One tap to settle the rest.', 'Life’s better shared.'];
  let k = 0; const say = () => { const s = el.querySelector('#sv-say'); if (s) { s.classList.remove('in'); setTimeout(() => { s.textContent = lines[k++ % lines.length]; s.classList.add('in'); }, 300); } };
  setTimeout(() => { el.querySelector('#sv-fill').style.width = Math.max(3, pct) + '%'; countUp(el.querySelector('#sv-pct'), pct); }, 500);
  const tick = () => {
    const now = new Date(), hz = homeZone();
    el.querySelector('#sv-clock').innerHTML = fmtT(hz).replace(':', '<span class="sv-colon">:</span>') + `<small>${String(now.getSeconds()).padStart(2, '0')}</small>`;
    el.querySelector('#sv-home').textContent = zoneCity(hz);
    el.querySelector('#sv-date').textContent = now.toLocaleDateString(LANG.code || undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    el.querySelector('#sv-zones').innerHTML = saverZones().map(z => { const h = +fmtT(z, { hour: '2-digit', minute: undefined }).slice(0, 2); return `<div><div class="sv-zone">${esc(zoneCity(z))} ${h >= 6 && h < 19 ? '☀︎' : '☾'}</div><div class="sv-zt">${fmtT(z)}</div></div>`; }).join('');
    const hr = now.getHours(); el.querySelector('#sv-mode').textContent = hr < 5 || hr >= 21 ? 'Night mode' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  };
  tick(); say();
  const iv = setInterval(tick, 1000), iv2 = setInterval(say, 7000);
  // Owie's eyes follow the pointer a little.
  const look = ev => { const p = el.querySelector('.ow-pupils'); if (!p) return; const r = el.querySelector('.owie').getBoundingClientRect(), dx = Math.max(-1, Math.min(1, (ev.clientX - r.x - r.width / 2) / 400)), dy = Math.max(-1, Math.min(1, (ev.clientY - r.y - r.height / 2) / 400)); p.setAttribute('transform', `translate(${(dx * 3.5).toFixed(1)} ${(dy * 3).toFixed(1)})`); };
  const t0 = Date.now(), quit = ev => { if (Date.now() - t0 < 1200) { if (ev.type === 'mousemove') look(ev); return; } stopSaver(); };
  SAVER = { el, iv, iv2, quit };
  ['mousemove', 'mousedown', 'keydown', 'touchstart', 'wheel'].forEach(e => addEventListener(e, quit, true));
}
function countUp(node, to) { const s = performance.now(); const f = t => { const p = Math.min(1, (t - s) / 1400), v = Math.round(to * (1 - Math.pow(1 - p, 3))); node.textContent = v + '%'; if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
function stopSaver() {
  if (!SAVER) return; const { el, iv, iv2, quit } = SAVER; SAVER = null;
  clearInterval(iv); clearInterval(iv2); ['mousemove', 'mousedown', 'keydown', 'touchstart', 'wheel'].forEach(e => removeEventListener(e, quit, true));
  el.classList.add('out'); setTimeout(() => el.remove(), 500);
  if (typeof lastActive !== 'undefined') lastActive = Date.now();
  if (S.settings.lock && S.settings.saverLock !== false) lockNow();
}
// Starts by itself after a while without use (desktop default: 10 minutes; off in the browser until switched on).
setInterval(() => { const m = S.settings.saverMins ?? (DESK ? 10 : 0); if (m && !SAVER && !LOCKED && !modal && Date.now() - lastActive > m * 6e4) startSaver(); }, 10e3);
function saverSettings() {
  const m = S.settings.saverMins ?? (DESK ? 10 : 0), zs = S.settings.saverZones || ZONES_DEFAULT;
  let all = []; try { all = Intl.supportedValuesOf('timeZone'); } catch (e) { all = ZONES_DEFAULT; }
  const pick = (i) => `<select class="datein" data-zone="${i}" aria-label="Time zone ${i + 1}">${all.map(z => `<option value="${z}" ${zs[i] === z ? 'selected' : ''}>${esc(zoneCity(z))} · ${esc(z.split('/')[0])}</option>`).join('')}</select>`;
  return `<div class="sec">Screen saver</div><div class="card setgroup">
    <div class="setrow"><div class="si" style="--c:#1D1925">${ms('bedtime')}</div><div class="grow"><div class="st">Night screen</div><div class="sd">A big clock, your other time zones and how much of your bills are dealt with, with Owie floating by.</div></div><button class="gbtn sm pro" data-a="saverstart">${ms('play_arrow')} Start now</button></div>
    <div class="setrow"><div class="si" style="--c:#475467">${ms('timer')}</div><div class="grow"><div class="st">Start by itself</div><div class="sd">After this long without using Owestar</div></div><select class="datein" id="s-savermins">${[[0, 'Never'], [2, '2 minutes'], [5, '5 minutes'], [10, '10 minutes'], [30, '30 minutes']].map(([v, l]) => `<option value="${v}" ${m === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="setrow"><div class="si" style="--c:#3E86D6">${ms('public')}</div><div class="grow"><div class="st">Other time zones</div><div class="sd">Shown under the clock</div></div><div class="actions">${[0, 1, 2].map(pick).join('')}</div></div></div>`;
}
function saverClick(a) { if (a === 'saverstart') { setTimeout(startSaver, 50); return true; } return false; }
function saverChange(t) {
  if (t.id === 's-savermins') { S.settings.saverMins = +t.value; save(); return true; }
  if (t.dataset && t.dataset.zone != null) { const zs = (S.settings.saverZones || ZONES_DEFAULT).slice(); zs[+t.dataset.zone] = t.value; S.settings.saverZones = zs; save(); return true; }
  return false;
}
