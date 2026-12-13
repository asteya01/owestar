// Pip, the Owestar mascot: a great horned owl in a violet scarf. Original art, drawn here as SVG.
// pip(size, mood) returns markup. Moods: '' (idle), 'cheer' (wings up, hops), 'sleep' (eyes closed).
// Pip's eyes follow the pointer. Settings → Pip turns him off (S.settings.pip === false).
let PIPN = 0;
const pipOn = () => !(S.settings && S.settings.pip === false);
function pip(size = 120, mood = '', view = '') {
  const u = 'pp' + (++PIPN), eye = x => `<g class="pip-eye"><circle cx="${x}" cy="172" r="30" fill="url(#${u}e)" stroke="#E0A31B" stroke-width="3"/><g class="pip-pupil"><circle cx="${x + 1}" cy="173" r="15" fill="#15121B"/><circle cx="${x + 7}" cy="166" r="5.5" fill="#fff"/><circle cx="${x - 5}" cy="180" r="2.4" fill="#fff" opacity=".8"/></g></g>`;
  const bars = [[150, 288], [188, 300], [226, 288]].map(([x, y]) => `<path d="M${x - 24} ${y}q24 14 48 0M${x - 22} ${y + 22}q22 13 44 0M${x - 20} ${y + 44}q20 12 40 0" />`).join('');
  return `<span class="pip ${mood ? 'pip-' + mood : ''}" style="width:${size}px;height:${view ? size : size * 1.05}px" role="img" aria-label="Pip the owl"><svg viewBox="${view || '0 0 400 420'}" width="100%" height="100%">
<defs>
<linearGradient id="${u}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9A8878"/><stop offset="1" stop-color="#6A5748"/></linearGradient>
<linearGradient id="${u}w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7E6858"/><stop offset="1" stop-color="#4E3F36"/></linearGradient>
<radialGradient id="${u}d" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#E2A468"/><stop offset=".7" stop-color="#C07A43"/><stop offset="1" stop-color="#8F5330"/></radialGradient>
<radialGradient id="${u}e" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#FFE56B"/><stop offset="1" stop-color="#FFB817"/></radialGradient>
<linearGradient id="${u}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9A6BFF"/><stop offset="1" stop-color="#4DA8FE"/></linearGradient>
<linearGradient id="${u}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6EBDA"/><stop offset="1" stop-color="#E2CDB0"/></linearGradient>
</defs>
<ellipse cx="200" cy="404" rx="108" ry="12" fill="#000" opacity=".22"/>
<g class="pip-all">
<g class="pip-tail"><path d="M168 372 L160 408 L186 392Z M232 372 L240 408 L214 392Z M200 376 L200 412 " fill="#5A4A3F"/></g>
<ellipse cx="200" cy="278" rx="116" ry="124" fill="url(#${u}b)"/>
<g class="pip-wingL"><ellipse cx="96" cy="288" rx="34" ry="88" fill="url(#${u}w)" transform="rotate(10 96 288)"/><g fill="#CDB89C" opacity=".75"><ellipse cx="88" cy="258" rx="7" ry="4"/><ellipse cx="102" cy="296" rx="7" ry="4"/><ellipse cx="86" cy="326" rx="6" ry="3.5"/></g></g>
<g class="pip-wingR"><ellipse cx="304" cy="288" rx="34" ry="88" fill="url(#${u}w)" transform="rotate(-10 304 288)"/><g fill="#CDB89C" opacity=".75"><ellipse cx="312" cy="258" rx="7" ry="4"/><ellipse cx="298" cy="296" rx="7" ry="4"/><ellipse cx="314" cy="326" rx="6" ry="3.5"/></g></g>
<ellipse cx="200" cy="318" rx="76" ry="90" fill="url(#${u}c)"/>
<g fill="none" stroke="#8B6B52" stroke-width="5" stroke-linecap="round" opacity=".7">${bars}</g>
<g class="pip-ear l"><path d="M104 130 Q84 64 118 28 Q146 66 158 104Z" fill="#4E3F36"/><path d="M118 108 Q108 72 120 50 Q136 74 142 100Z" fill="#C98550"/></g>
<g class="pip-ear r"><path d="M296 130 Q316 64 282 28 Q254 66 242 104Z" fill="#4E3F36"/><path d="M282 108 Q292 72 280 50 Q264 74 258 100Z" fill="#C98550"/></g>
<ellipse cx="200" cy="168" rx="118" ry="96" fill="url(#${u}b)"/>
<g fill="#CDB89C" opacity=".6"><ellipse cx="116" cy="118" rx="9" ry="4.5"/><ellipse cx="284" cy="118" rx="9" ry="4.5"/><ellipse cx="170" cy="96" rx="8" ry="4"/><ellipse cx="232" cy="94" rx="8" ry="4"/><ellipse cx="200" cy="84" rx="7" ry="3.5"/></g>
<ellipse cx="150" cy="176" rx="64" ry="60" fill="url(#${u}d)" stroke="#4A3328" stroke-width="5"/><ellipse cx="250" cy="176" rx="64" ry="60" fill="url(#${u}d)" stroke="#4A3328" stroke-width="5"/>
<path d="M200 130 L176 160 L200 206 L224 160Z" fill="#F6EBDA" stroke="#4A3328" stroke-width="3" stroke-linejoin="round"/>
${eye(150)}${eye(250)}
<path d="M114 142 Q150 120 182 146 Q150 134 114 142Z M286 142 Q250 120 218 146 Q250 134 286 142Z" fill="#3A2A22"/>
<path d="M188 188 Q200 180 212 188 Q208 220 200 228 Q192 220 188 188Z" fill="#46424F"/><path d="M194 190 Q200 186 205 190" stroke="#8D88A0" stroke-width="3" fill="none" stroke-linecap="round"/>
<ellipse cx="200" cy="244" rx="34" ry="20" fill="#FBF6EC" stroke="#4A3328" stroke-width="3"/>
<path d="M248 296 q26 2 32 44 q-18 10 -34 -2Z" fill="url(#${u}s)"/><path d="M92 262 Q200 296 308 262 L312 292 Q200 330 88 292Z" fill="url(#${u}s)"/><path d="M92 262 Q200 296 308 262" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3"/>
<path d="M200 270 q4 14 20 18 q-16 4 -20 20 q-4 -16 -20 -20 q16 -4 20 -18Z" fill="#FFE08A" transform="translate(0,6)"/>
<path d="M152 392 q-4 12 -26 12 M166 396 q0 12 -20 16 M248 392 q4 12 26 12 M234 396 q0 12 20 16" stroke="#3A2A22" stroke-width="7" fill="none" stroke-linecap="round"/>
</g></svg></span>`;
}
function pipFor(icon) { if (!pipOn()) return ''; return ({ groups: 1, group: 1, receipt_long: 1, event_repeat: 1, home: 1, smart_toy: 1, payments: 1, event: 1, verified: 'cheer', savings: 1 })[icon] ? pip(icon === 'verified' ? 96 : 104, icon === 'verified' ? 'cheer' : '') : ''; }
// his eyes follow you
{ let raf = 0; document.addEventListener('pointermove', e => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; const r = document.documentElement.style; r.setProperty('--px', ((e.clientX / innerWidth) * 2 - 1).toFixed(2)); r.setProperty('--py', ((e.clientY / innerHeight) * 2 - 1).toFixed(2)); }); }, { passive: true }); }
// a small cheer from the corner on a good moment
function pipSay(text, mood = 'cheer') {
  if (!pipOn()) return; document.getElementById('pipsay')?.remove();
  const el = document.createElement('div'); el.id = 'pipsay'; el.setAttribute('role', 'status'); el.innerHTML = `${pip(64, mood)}<div class="pipbub">${esc(text)}</div>`; document.body.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 3200);
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-a=pipset]'); if (!t) return; e.stopPropagation(); S.settings.pip = t.dataset.k === 'on'; save(); render(); if (S.settings.pip) setTimeout(() => pipSay('Hi, I’m Pip. I’ll keep you square.', 'cheer'), 250); }, true);
{ const _st = settingsScreen; settingsScreen = function () { const h = _st.apply(this, arguments); if (typeof h !== 'string' || h.includes('Pip, your AI companion')) return h; const i = h.indexOf('>Light or dark<'); if (i < 0) return h; const j = h.lastIndexOf('<div class="setrow"', i); if (j < 0) return h;
  const row = `<div class="setrow"><div class="si" style="--c:#8F5330">${ms('auto_awesome')}</div><div class="grow"><div class="st">Pip, your AI companion</div><div class="sd">Ask Pip about your bills, friends and groups. He also cheers on good moments.</div></div><button class="toggle" data-a="pipset" data-k="${pipOn() ? 'off' : 'on'}" aria-pressed="${pipOn()}" aria-label="Pip"><i></i></button></div>`;
  return h.slice(0, j) + row + h.slice(j); }; }
{ const _sq = squareMoment; squareMoment = function (who, amount) { _sq.apply(this, arguments); if (pipOn()) setTimeout(() => pipSay('Square! Nicely done.', 'cheer'), 900); }; }
{ const _w = welcome; welcome = function () { const h = _w.apply(this, arguments); if (typeof h !== 'string' || !pipOn()) return h; return h.replace('<h2 class="wh">', `<div class="welpip">${pip(150, 'cheer')}</div><h2 class="wh">`); }; }

// the owl celebrates when you pay, settle or add something
{ const _say = say; say = function (msg) { const r = _say.apply(this, arguments); try { const s = String(msg || ''); if (pipOn() && /^(payment|paid|marked|added|recorded|settled)/i.test(s) && !/undone|removed/i.test(s)) setTimeout(() => pipSay(/payment|paid|settled|marked/i.test(s) ? 'Paid. Nicely done.' : 'Added. I’ve got it.', 'cheer'), 500); } catch (e) { } return r; }; }
