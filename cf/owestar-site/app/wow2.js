/* wow2.js — v1.6.5: the Owestar leaderboard (animated podium with three happy Pips), after-the-win moments
   (what's new, "tell a friend" after your first square), and passkey unlock for app lock.
   Buttons use data-w like wow.js. Loaded after wow.js. */

Object.assign(ICONS, {
  emoji_events: ['0 -960 960 960', '<path d="M320-120v-80h120v-124q-69-12-120-60t-64-116H160q-33 0-56.5-23.5T80-600v-120h160v-120h480v120h160v120q0 33-23.5 56.5T800-520H764q-13 68-64 116t-120 60v124h120v80H320ZM240-640v-120h-80v80q0 20 80 40Zm480 0q80-20 80-40v-80h-80v120Z"/>'],
});

// ---------------------------------------------------------------- Pip with feelings (all happy, each different)
// feel: 'joy' (crown, big grin), 'glee' (eyes squeezed shut in a happy arc, hearts), 'proud' (starry eyes, open smile)
function pipFeel(size, feel) {
  const html = pip(size, feel === 'joy' ? 'cheer' : '');
  const u = 'pp' + PIPN;   // pip() just made gradients with this prefix
  const blush = '<ellipse cx="108" cy="214" rx="17" ry="10" fill="#FF7AA8" opacity=".5"/><ellipse cx="292" cy="214" rx="17" ry="10" fill="#FF7AA8" opacity=".5"/>';
  const star = (x, y, r, f) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; d += (i ? 'L' : 'M') + (x + Math.cos(a) * rr).toFixed(1) + ' ' + (y + Math.sin(a) * rr).toFixed(1); } return `<path d="${d}Z" fill="${f}"/>`; };
  let extra = '';
  if (feel === 'joy') {
    extra = `<defs><linearGradient id="${u}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE27A"/><stop offset="1" stop-color="#F0A81E"/></linearGradient></defs>
      <g class="pip-crown"><path d="M146 76 L156 16 L182 50 L200 8 L218 50 L244 16 L254 76Z" fill="url(#${u}g)" stroke="#B9770E" stroke-width="5" stroke-linejoin="round"/><rect x="146" y="70" width="108" height="14" rx="6" fill="#F0A81E" stroke="#B9770E" stroke-width="4"/><circle cx="200" cy="42" r="7" fill="#9A6BFF"/><circle cx="168" cy="52" r="5" fill="#4DA8FE"/><circle cx="232" cy="52" r="5" fill="#FF7AA8"/></g>
      ${blush}<path d="M164 236 Q200 272 236 236Z" fill="#7A2E2E" stroke="#4A3328" stroke-width="4" stroke-linejoin="round"/><path d="M180 252 Q200 266 220 252 Q200 246 180 252Z" fill="#FF8FA3"/>
      <g class="pip-spark">${star(112, 120, 13, '#FFF6C9')}${star(290, 132, 10, '#FFF6C9')}${star(60, 200, 9, '#FFE27A')}</g>`;
  } else if (feel === 'glee') {
    extra = `<ellipse cx="150" cy="174" rx="34" ry="34" fill="url(#${u}d)"/><ellipse cx="250" cy="174" rx="34" ry="34" fill="url(#${u}d)"/>
      <path d="M122 184 Q150 146 178 184" fill="none" stroke="#3A2A22" stroke-width="10" stroke-linecap="round"/><path d="M222 184 Q250 146 278 184" fill="none" stroke="#3A2A22" stroke-width="10" stroke-linecap="round"/>
      ${blush}<path d="M170 238 Q200 262 230 238" fill="none" stroke="#4A3328" stroke-width="6" stroke-linecap="round"/>
      <g class="pip-heart"><path d="M318 96 q-14 -18 -26 -4 q-10 14 26 36 q36 -22 26 -36 q-12 -14 -26 4Z" fill="#FF5C8A" transform="scale(.8) translate(80 30)"/></g>`;
  } else {
    extra = `<circle cx="150" cy="172" r="30" fill="url(#${u}e)"/><circle cx="250" cy="172" r="30" fill="url(#${u}e)"/>
      <g class="pip-star">${star(150, 174, 24, '#3A2A22')}${star(250, 174, 24, '#3A2A22')}${star(144, 166, 6, '#fff')}${star(244, 166, 6, '#fff')}</g>
      ${blush}<path d="M170 232 Q200 270 230 232Z" fill="#7A2E2E" stroke="#4A3328" stroke-width="4" stroke-linejoin="round"/><path d="M186 250 Q200 262 214 250 Q200 244 186 250Z" fill="#FF8FA3"/>
      <path d="M112 128 Q132 112 158 124" fill="none" stroke="#3A2A22" stroke-width="7" stroke-linecap="round"/><path d="M288 128 Q268 112 242 124" fill="none" stroke="#3A2A22" stroke-width="7" stroke-linecap="round"/>`;
  }
  return html.replace(/<\/g><\/svg><\/span>$/, `<g class="pip-feel pip-feel-${feel}">${extra}</g></g></svg></span>`);
}

// ---------------------------------------------------------------- leaderboard
const LB = [
  { n: 'User1', pts: 2480, feel: 'joy', rank: 1 },
  { n: 'User2', pts: 1960, feel: 'glee', rank: 2 },
  { n: 'User3', pts: 1520, feel: 'proud', rank: 3 },
];
function wowBoardBody() {
  const col = u => `<div class="lb-col r${u.rank}"><div class="lb-who"><div class="lb-pip">${pipFeel(u.rank === 1 ? 128 : 104, u.feel)}</div><b class="lb-name">${esc(u.n)}</b><span class="lb-pts" data-to="${u.pts}">0</span></div>
    <div class="lb-blk"><i class="lb-shine"></i><span class="lb-num">${u.rank}</span></div></div>`;
  const order = [LB[1], LB[0], LB[2]];
  return `${wowHead('emoji_events', 'Leaderboard')}<div class="mbd lb-wrap">
    <div class="lb-sub">Owestar’s best users this month</div>
    <div class="lb" id="lb"><div class="lb-rays" aria-hidden="true"></div>
      <span class="lb-tw t1"></span><span class="lb-tw t2"></span><span class="lb-tw t3"></span><span class="lb-tw t4"></span><span class="lb-tw t5"></span>
      <div class="lb-row">${order.map(col).join('')}</div><div class="lb-floor"></div></div>
    <div class="lb-note">${ms('bolt', 16)} Points come from settling up on time, logging expenses and keeping groups square. Preview board.</div></div>`;
}
function wowBoard() {
  wowOpen(() => wowModal('Leaderboard', wowBoardBody(), 520));
  setTimeout(() => {
    const lb = document.getElementById('lb'); if (!lb) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || S.settings.calm;
    lb.classList.add('on');
    lb.querySelectorAll('.lb-pts').forEach(el => { const to = +el.dataset.to, t0 = performance.now(), d = calm ? 1 : 1500, delay = calm ? 0 : 900;
      const tick = t => { const k = Math.min(1, Math.max(0, (t - t0 - delay) / d)), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e).toLocaleString() + ' pts'; if (k < 1 && document.body.contains(el)) requestAnimationFrame(tick); };
      requestAnimationFrame(tick); });
    if (!calm && typeof burst === 'function') setTimeout(() => { const r = lb.getBoundingClientRect(); burst('settle', r.left + r.width / 2, r.top + r.height * .3); try { haptic('success'); } catch (e) { } }, 1500);
  }, 60);
}

(function () {
  const s = document.createElement('style'); s.id = 'wow2-css'; s.textContent = `
.lb-wrap{padding-top:4px}
.lb-sub{text-align:center;font-weight:700;letter-spacing:-.01em;margin:0 0 6px;color:var(--ink2,inherit)}
.lb{position:relative;height:400px;margin:0 -6px;overflow:hidden;border-radius:18px;background:radial-gradient(120% 90% at 50% 0%,color-mix(in srgb,var(--p,#5E43C8) 22%,transparent),transparent 70%),linear-gradient(180deg,color-mix(in srgb,var(--p,#5E43C8) 8%,transparent),transparent)}
.lb-rays{position:absolute;left:50%;top:6%;width:520px;height:520px;margin-left:-260px;background:repeating-conic-gradient(from 0deg,color-mix(in srgb,#FFE27A 28%,transparent) 0 8deg,transparent 8deg 24deg);-webkit-mask:radial-gradient(circle,#000 0,transparent 66%);mask:radial-gradient(circle,#000 0,transparent 66%);opacity:0;transform:scale(.6)}
.lb.on .lb-rays{animation:lbrays 1s .9s var(--spring,ease) forwards,lbspin 26s 1.9s linear infinite}
.lb-row{position:absolute;left:0;right:0;bottom:22px;display:flex;align-items:flex-end;justify-content:center;gap:8px;padding:0 10px}
.lb-col{flex:1 1 0;max-width:150px;display:flex;flex-direction:column;align-items:center}
.lb-who{display:flex;flex-direction:column;align-items:center;gap:1px;margin-bottom:6px;position:relative;z-index:2;opacity:0;transform:translateY(-170px)}
.lb-pip{filter:drop-shadow(0 10px 14px rgba(0,0,0,.28))}
.lb-pip .pip{display:block}
.lb-name{font-size:15px;letter-spacing:-.01em}
.lb-pts{font-size:12px;font-weight:700;color:var(--p,#5E43C8);font-variant-numeric:tabular-nums}
.lb-blk{position:relative;width:100%;border-radius:14px 14px 4px 4px;display:flex;align-items:flex-start;justify-content:center;padding-top:10px;transform:scaleY(0);transform-origin:bottom;overflow:hidden;box-shadow:0 18px 30px -14px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.5)}
.lb-col.r1 .lb-blk{height:150px;background:linear-gradient(180deg,#FFE27A,#F0A81E 60%,#C98310)}
.lb-col.r2 .lb-blk{height:112px;background:linear-gradient(180deg,#F1F2F7,#BFC3D4 60%,#9096AE)}
.lb-col.r3 .lb-blk{height:84px;background:linear-gradient(180deg,#F2C39A,#CB8650 60%,#A0602F)}
.lb-num{font-size:44px;font-weight:900;letter-spacing:-.05em;color:rgba(40,24,6,.55);text-shadow:0 1px 0 rgba(255,255,255,.55)}
.lb-shine{position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.65),transparent);transform:skewX(-14deg)}
.lb-floor{position:absolute;left:8px;right:8px;bottom:12px;height:12px;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.28),transparent);filter:blur(2px)}
.lb-tw{position:absolute;width:10px;height:10px;opacity:0;background:#FFE27A;clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%)}
.lb-tw.t1{left:14%;top:18%}.lb-tw.t2{left:82%;top:24%}.lb-tw.t3{left:30%;top:46%}.lb-tw.t4{left:70%;top:52%}.lb-tw.t5{left:50%;top:10%}
.lb.on .lb-tw{animation:lbtw 2.4s 1.4s ease-in-out infinite}.lb.on .lb-tw.t2{animation-delay:1.9s}.lb.on .lb-tw.t3{animation-delay:2.3s}.lb.on .lb-tw.t4{animation-delay:1.6s}.lb.on .lb-tw.t5{animation-delay:2.1s}
.lb.on .lb-blk{animation:lbrise .7s var(--spring,cubic-bezier(.22,1.28,.36,1)) forwards}
.lb.on .r3 .lb-blk{animation-delay:.05s}.lb.on .r2 .lb-blk{animation-delay:.3s}.lb.on .r1 .lb-blk{animation-delay:.55s}
.lb.on .lb-shine{animation:lbshine 1.1s 1.3s ease-out 1 forwards}
.lb.on .lb-who{animation:lbdrop .9s var(--spring,cubic-bezier(.22,1.28,.36,1)) forwards}
.lb.on .r3 .lb-who{animation-delay:.55s}.lb.on .r2 .lb-who{animation-delay:.8s}.lb.on .r1 .lb-who{animation-delay:1.05s}
.lb.on .lb-pip{animation:lbbob 2.8s 2s ease-in-out infinite}.lb.on .r2 .lb-pip{animation-delay:2.4s}.lb.on .r3 .lb-pip{animation-delay:2.8s}
.lb .pip-crown{transform-box:fill-box;transform-origin:50% 100%}
.lb.on .pip-crown{animation:lbcrown .7s 1.5s var(--spring,ease) backwards}
.lb .pip-spark path,.lb .pip-heart,.lb .pip-star path:nth-child(n+3){transform-box:fill-box;transform-origin:center}
.lb.on .pip-spark path{animation:lbtw 1.6s ease-in-out infinite}.lb.on .pip-spark path:nth-child(2){animation-delay:.5s}.lb.on .pip-spark path:nth-child(3){animation-delay:1s}
.lb.on .pip-heart{animation:lbheart 1.4s ease-in-out infinite}
.lb.on .pip-star path:nth-child(n+3){animation:lbtw 1.2s ease-in-out infinite}
.lb-note{display:flex;gap:8px;align-items:flex-start;margin-top:12px;font-size:12px;line-height:1.4;color:var(--ink3,#777)}
.lb-note .ms{flex:none;color:var(--p)}
@keyframes lbrise{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes lbdrop{0%{opacity:0;transform:translateY(-170px) scale(.9)}55%{opacity:1}100%{opacity:1;transform:none}}
@keyframes lbbob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px) rotate(-1.5deg)}}
@keyframes lbcrown{from{opacity:0;transform:translateY(-40px) rotate(-24deg) scale(.4)}}
@keyframes lbrays{to{opacity:1;transform:scale(1)}}
@keyframes lbspin{to{transform:rotate(360deg) scale(1)}}
@keyframes lbshine{from{left:-60%}to{left:140%}}
@keyframes lbtw{0%,100%{opacity:0;transform:scale(.3) rotate(0)}50%{opacity:1;transform:scale(1) rotate(40deg)}}
@keyframes lbheart{0%,100%{transform:scale(1)}50%{transform:scale(1.18)}}
@media (max-width:420px){.lb{height:380px}.lb-num{font-size:38px}.lb-name{font-size:14px}}
@media (prefers-reduced-motion:reduce){.lb *{animation:none!important}.lb .lb-blk{transform:none}.lb .lb-who{opacity:1;transform:none}.lb .lb-rays,.lb-tw{opacity:.5;transform:none}}
.quiet .qacts{grid-template-columns:repeat(3,minmax(0,1fr))}
.quiet .qacts .qa:last-child:nth-child(3n+1){grid-column:1/-1}
@media(min-width:900px){.quiet .qacts{grid-template-columns:repeat(5,minmax(0,1fr));max-width:760px}.quiet .qacts .qa:last-child:nth-child(3n+1){grid-column:auto}}

/* lock screen: it lives on <body>, outside the app, so it carries its own colours (it used to be see-through) */
#lockscr{--p:#6B4FE0;--bgx:light-dark(#FAFAF8,#0E0E10);--inkx:light-dark(#17151f,#f5f4fa);--mutex:light-dark(#6b6878,#a7a3b6);--keyx:light-dark(rgba(20,16,40,.06),rgba(255,255,255,.09));color-scheme:light dark;color:var(--inkx);font-family:'DM Sans',system-ui,sans-serif;
  background:radial-gradient(110% 70% at 50% 0%,color-mix(in srgb,var(--p) 30%,var(--bgx)),var(--bgx) 72%)!important;-webkit-backdrop-filter:none;backdrop-filter:none}
#lockscr .muted{color:var(--mutex);min-height:20px;font-size:14px}#lockscr .neg{color:#E0553A;font-weight:600}
#lockscr .lockin{gap:14px}
#lockscr .dots{display:flex;gap:16px;margin:10px 0 6px}#lockscr .dots i{width:14px;height:14px;border-radius:50%;border:2px solid var(--p);background:transparent;animation:none}
#lockscr .dots i.on{background:var(--p);transform:scale(1.15)}#lockscr .dots.shake{animation:shk .4s}
#lockscr .keys{display:grid;grid-template-columns:repeat(3,76px);gap:14px;margin:8px 0}
#lockscr .keys button{width:76px;height:76px;border-radius:50%;border:0;background:var(--keyx);color:var(--inkx);font:600 28px/1 'DM Sans',system-ui,sans-serif;cursor:pointer;transition:transform .15s var(--spring,ease),background .15s;-webkit-tap-highlight-color:transparent}
#lockscr .keys button:active{transform:scale(.9);background:color-mix(in srgb,var(--p) 28%,transparent)}
#lockscr .keys button:disabled{opacity:.3;cursor:not-allowed}
#lockscr .lnk{background:none;border:0;color:var(--mutex);font:500 14px 'DM Sans',system-ui,sans-serif;cursor:pointer;padding:8px}
#lockscr .gbtn{font:600 15px/1 'DM Sans',system-ui,sans-serif;padding:12px 18px;border-radius:12px;border:1px solid color-mix(in srgb,var(--p) 40%,transparent);background:color-mix(in srgb,var(--p) 14%,transparent);color:var(--inkx);display:inline-flex;align-items:center;gap:8px;cursor:pointer}
`;
  document.head.appendChild(s);
})();

// Home: a Leaderboard tile after Badges
{ const _h = home; home = function () { const h = _h.apply(this, arguments); if (typeof h !== 'string' || h.includes('data-w="board"')) return h;
    return h.replace(/(<button class="qa" data-w="badges">[^]*?<\/button>)/, c => c + `<button class="qa" data-w="board">${ms('emoji_events', 18)} Leaderboard</button>`); }; }
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-w=board]'); if (!t) return; e.preventDefault(); e.stopPropagation(); wowBoard(); }, true);

// ---------------------------------------------------------------- passkey unlock (Face ID, Touch ID, Windows Hello, security keys)
// The passkey's public key is kept in the lock settings. Unlocking asks the device to prove it's you, then we CHECK the
// signature ourselves (challenge, type, origin and an ES256 signature), so a stray "yes" from the browser isn't enough.
const wowB64 = b => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const wowUnB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const wowDer2Raw = d => { d = new Uint8Array(d); let i = 2; if (d[1] & 0x80) i += d[1] & 0x7f; const rd = () => { i++; let n = d[i++]; let v = d.slice(i, i + n); i += n; while (v.length > 32 && v[0] === 0) v = v.slice(1); const o = new Uint8Array(32); o.set(v, 32 - v.length); return o; }; const r = rd(), s = rd(); const out = new Uint8Array(64); out.set(r); out.set(s, 32); return out; };
async function wowPasskeyAdd() {
  if (!window.PublicKeyCredential || !navigator.credentials) { say('This browser can’t make passkeys.'); return false; }
  try {
    const cred = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Owestar' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'owestar-device', displayName: 'Owestar on this device' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }], authenticatorSelection: { userVerification: 'required', residentKey: 'preferred' }, timeout: 60000, attestation: 'none' } });
    const spki = cred.response.getPublicKey && cred.response.getPublicKey(); if (!spki) throw new Error('no key');
    S.settings.lock.pk = { id: wowB64(cred.rawId), key: wowB64(spki) }; save(); render(); say('Passkey added', null, { icon: 'fingerprint' }); return true;
  } catch (e) { say('Passkey wasn’t added'); return false; }
}
async function wowPasskeyGet(pk) {
  try {
    if (!pk || !pk.id || !pk.key) return false;
    const chal = crypto.getRandomValues(new Uint8Array(32));
    const a = await navigator.credentials.get({ publicKey: { challenge: chal, allowCredentials: [{ type: 'public-key', id: wowUnB64(pk.id) }], userVerification: 'required', timeout: 60000 } });
    if (!a) return false;
    const cd = new Uint8Array(a.response.clientDataJSON), info = JSON.parse(new TextDecoder().decode(cd));
    if (info.type !== 'webauthn.get' || info.challenge !== wowB64(chal) || info.origin !== location.origin) return false;
    const ad = new Uint8Array(a.response.authenticatorData); if (!(ad[32] & 0x04)) return false;   // user-verified flag
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', cd)), data = new Uint8Array(ad.length + 32); data.set(ad); data.set(hash, ad.length);
    const key = await crypto.subtle.importKey('spki', wowUnB64(pk.key), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, wowDer2Raw(a.response.signature), data);
  } catch (e) { return false; }
}
{ const _l = lockSettings; lockSettings = function () { const h = _l.apply(this, arguments); const L = S.settings.lock; if (!L || h.includes('Erase this device')) return h;
    const rows = `<div class="setrow"><div class="si" style="--c:#2F7BFF">${ms('fingerprint')}</div><div class="grow"><div class="st">Passkey</div><div class="sd">${L.pk ? 'On. Open Owestar with Face ID, Touch ID or Windows Hello. Your PIN still works.' : 'Open Owestar with Face ID, Touch ID or Windows Hello instead of typing your PIN.'}</div></div>${L.pk ? `<button class="gbtn sm danger" data-w="pkoff">Remove</button>` : `<button class="gbtn sm pro" data-w="pkadd">Add passkey</button>`}</div>
      <div class="setrow"><div class="si" style="--c:#B4471B">${ms('shield_lock')}</div><div class="grow"><div class="st">Erase this device after 10 wrong PINs</div><div class="sd">After 5 wrong tries Owestar makes you wait (30 seconds, then longer). This also wipes the data on this device at 10. Your backup and sync stay safe.</div></div><button class="toggle" data-w="pkwipe" aria-pressed="${!!L.wipe}" aria-label="Erase after 10 wrong PINs"><i></i></button></div>`;
    const i = h.lastIndexOf('</div>'); return h.slice(0, i) + rows + h.slice(i); }; }
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-w=pkadd],[data-w=pkoff],[data-w=pkwipe]'); if (!t) return; e.preventDefault(); e.stopPropagation(); const w = t.dataset.w, L = S.settings.lock; if (!L) return;
  if (w === 'pkadd') wowPasskeyAdd(); else if (w === 'pkoff') { delete L.pk; save(); render(); say('Passkey removed'); } else { L.wipe = !L.wipe; save(); render(); say(L.wipe ? 'This device will erase after 10 wrong PINs' : 'Erase after wrong PINs is off'); } }, true);

// ---------------------------------------------------------------- email a reminder (Brevo, through the Owestar server)
{ const _rm = requestModal; requestModal = function () { const h = _rm.apply(this, arguments); if (typeof h !== 'string' || !modal || !sbcOn() || h.includes('rq-email')) return h;
    const last = (S.mailTo || {})[String(modal.name).toLowerCase()] || '';
    const box = `<div class="rq-mail" style="margin:12px 0 0"><label class="flabel" for="rq-email">Email a reminder</label><div class="row" style="gap:8px"><input class="field" id="rq-email" type="email" inputmode="email" autocomplete="off" placeholder="${esc(modal.name)}’s email" value="${esc(last)}"><button class="gbtn" data-w="rqmail">${ms('mail', 18)} Send</button></div><label class="faint" style="display:flex;gap:8px;align-items:center;margin-top:6px"><input type="checkbox" id="rq-later"> Remind them again in 24 hours</label></div>`;
    const i = h.indexOf('<div class="mft">'); return i < 0 ? h : h.slice(0, i) + box + h.slice(i); }; }
async function wowEmailRemind(m, to, later) {
  const base = (typeof OWESTAR_SERVER !== 'undefined' && OWESTAR_SERVER) || S.settings.chatServer || ''; if (!/^https?:/.test(base)) throw new Error('Email reminders need the Owestar server.');
  await SB.fresh();
  const body = { to, toName: m.name, fromName: (S.me && S.me.name !== 'You' && S.me.name) || '', amount: m.amount, cur: m.cur, group: m.note };
  const r = await fetch(base.replace(/\/+$/, '') + '/mail/remind', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + SB.ses.access }, body: JSON.stringify(body) });
  let j = {}; try { j = await r.json(); } catch (e) { }
  if (!r.ok) throw new Error(j.error || 'The email didn’t go out.');
  if (later) { await fetch(base.replace(/\/+$/, '') + '/mail/remind', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + SB.ses.access }, body: JSON.stringify({ ...body, sendAt: new Date(Date.now() + 24 * 36e5).toISOString() }) }).catch(() => { }); }
  return j;
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-w=rqmail]'); if (!t) return; e.preventDefault(); e.stopPropagation();
  const to = ((document.getElementById('rq-email') || {}).value || '').trim(), later = !!(document.getElementById('rq-later') || {}).checked;
  if (!/^\S+@\S+\.\S+$/.test(to)) { say('Enter a valid email address.'); return; }
  t.disabled = true; const m = modal;
  wowEmailRemind(m, to, later).then(() => { S.mailTo = S.mailTo || {}; S.mailTo[String(m.name).toLowerCase()] = to; save(); say(`Reminder emailed to ${m.name}${later ? ' (and again tomorrow)' : ''}`, null, { icon: 'mail' }); }).catch(err => { t.disabled = false; say(err.message); }); }, true);

// ---------------------------------------------------------------- what's new, then (once in a while) "tell a friend"
const WOW_VER = '1.9.0', WOW_NEW = [
  ['mic', 'Say it', 'Tap the mic and say "Dinner 45 with Sam, I paid". Owestar fills in the expense for you to check.'],
  ['auto_awesome', 'Read it sharper', 'Receipt looking wrong? One tap re-reads it with a stronger reader. Asks first, every time.'],
  ['texture', 'Materials, rebuilt', 'Crystal glass over a drifting colour mesh, plus Parchment, Aurora, Obsidian and Pulse. Settings > Appearance > Material.'],
  ['lock', 'Locks, with everyone’s OK', 'Lock adding expenses, edits or payments with a friend. It only starts when everyone says yes. Find it in Friends.'],
  ['person_add', 'Add friends your way', 'One person, a couple, or a whole group at once. Paste names or pick from contacts.'],
  ['emoji_events', 'The Leaderboard is here', 'A real section with levels, weekly quests and a streak. Rank friends and whole groups.'],
  ['shuffle', 'Who pays?', 'A fair spin that favours whoever has covered the least.'],
  ['campaign', 'Nudge writer', 'The right words for asking for money back, in five tones.'],
  ['palette', 'Colours that change everything', 'Pick an accent and the whole app takes on its colour, not just the buttons.'],
  ['auto_awesome', 'Liquid glass, redone', 'Clear, neutral glass on the tab bar and toasts, with a light that follows your finger.'],
  ['workspace_premium', 'Perks for Pro and Max', 'Any colour, spending forecast, private mode, Pip’s wardrobe and smart rules.'],
  ['emoji_events', 'The leaderboard', 'An animated podium with three very happy Pips.'],
];
const wowStats = () => { let ex = 0, pay = 0; S.groups.forEach(g => g.expenses.forEach(e => e.settle ? pay++ : ex++)); return { ex, pay, groups: S.groups.length, friends: (S.friends || []).length }; };
function wowNewBody() {
  return `${wowHead('auto_awesome', 'New in Owestar ' + WOW_VER)}<div class="mbd"><div class="wn-list">${WOW_NEW.slice(0, 6).map(([i, t, d]) => `<div class="wn-row"><span class="wn-ic">${ms(i, 20)}</span><div><b>${esc(t)}</b><div class="faint">${esc(d)}</div></div></div>`).join('')}</div>
    <div class="mft"><span class="grow"></span><button class="gbtn pro" data-w="newok">Nice</button></div></div>`;
}
function wowAskBody(why) {
  const s = wowStats(), line = s.ex ? `You’ve logged <b>${s.ex}</b> expense${s.ex === 1 ? '' : 's'} across <b>${s.groups}</b> group${s.groups === 1 ? '' : 's'} on Owestar.` : 'Thanks for trying Owestar.';
  const g = S.groups.find(x => x.expenses.length) || null;
  return `${wowHead('favorite', why === 'square' ? 'You’re square!' : 'Enjoying Owestar?')}<div class="mbd" style="text-align:center"><div class="wn-pip">${pipFeel(96, 'glee')}</div>
    <div style="margin:6px 0 4px;font-size:15px">${line}</div><div class="faint" style="margin-bottom:12px">Owestar is built by a very small team. The best thing you can do is tell one friend who splits bills with you.</div>
    <div class="col" style="gap:8px"><button class="gbtn pro" data-w="askshare">${ms('ios_share', 18)} Tell a friend</button>${g ? `<button class="gbtn" data-w="askrecap" data-id="${g.id}">${ms('image', 18)} Share ${esc(g.name)} recap</button>` : ''}<button class="gbtn" data-w="askidea">${ms('bolt', 18)} Send an idea or bug</button><button class="lnk faint" data-w="askno">Not now</button></div></div>`;
}
function wowAsk(why) { S.asked = Date.now(); save(); wowOpen(() => wowModal('Tell a friend', wowAskBody(why), 420)); }
function wowMaybeNew() {
  if (!S.welcomed || !wowLive() || (navigator.webdriver && !window.__WHATSNEW) || modal || S.settings.lock && typeof LOCKED !== 'undefined' && LOCKED) return;
  if (S.seenVer !== WOW_VER) { const first = !S.seenVer; S.seenVer = WOW_VER; save(); if (!first) { wowOpen(() => wowModal("What's new", wowNewBody(), 440)); S.askAfterNew = true; } }
}
setTimeout(wowMaybeNew, 2600);
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-w=newok],[data-w=askshare],[data-w=askrecap],[data-w=askidea],[data-w=askno]'); if (!t) return; e.preventDefault(); e.stopPropagation(); const w = t.dataset.w;
  if (w === 'newok') { modal = null; render(); const s = wowStats(); if (S.askAfterNew && s.ex >= 3 && Date.now() - (S.asked || 0) > 45 * 864e5) setTimeout(() => wowAsk('new'), 500); S.askAfterNew = false; }
  else if (w === 'askshare') { modal = null; render(); const url = (typeof OWESTAR_SITE !== 'undefined' ? OWESTAR_SITE : OWESTAR_HOME) + '/', text = 'Split bills, rent and trips with me on Owestar. Everyone square, every time.'; if (navigator.share) navigator.share({ title: 'Owestar', text, url }).catch(() => { }); else { try { navigator.clipboard.writeText(text + ' ' + url); say('Link copied'); } catch (x) { say(url); } } }
  else if (w === 'askrecap') { modal = null; render(); wowRecap(t.dataset.id); }
  else if (w === 'askidea') { modal = null; SB.on() ? sbClick({ dataset: { k: 'ideas' } }) : (location.href = 'mailto:' + ((typeof OWESTAR_EMAIL !== 'undefined' && OWESTAR_EMAIL) || 'hello@owestar.app') + '?subject=Owestar%20idea'); }
  else { modal = null; render(); } }, true);
// the best moment to ask is right after you finish something: when a group lands on square (not more than every 45 days, and not in the demo)
{ const _sq = squareMoment; squareMoment = function () { const r = _sq.apply(this, arguments); try { const s = wowStats(); if (wowLive() && !(navigator.webdriver && !window.__WHATSNEW) && s.ex >= 3 && Date.now() - (S.asked || 0) > 45 * 864e5) setTimeout(() => { if (!modal) wowAsk('square'); }, 4200); } catch (e) { } return r; }; }
(function () { const s = document.createElement('style'); s.id = 'wow2b-css'; s.textContent = `
.wn-list{display:grid;gap:14px;margin:4px 0 8px;max-height:56vh;overflow:auto}.wn-row{display:flex;gap:12px;align-items:flex-start}.wn-row b{display:block;margin-bottom:2px}
.wn-ic{flex:none;width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:color-mix(in srgb,var(--p,#5E43C8) 14%,transparent);color:var(--p,#5E43C8)}
.wn-pip{display:flex;justify-content:center;animation:lbbob 2.8s ease-in-out infinite}.col{display:flex;flex-direction:column}
@media (prefers-reduced-motion:reduce){.wn-pip{animation:none}}`; document.head.appendChild(s); })();


// ---------------------------------------------------------------- pin to dock (browser and installed web app)
Object.assign(ICONS, { push_pin: ICONS.push_pin || ['0 -960 960 960', '<path d="m640-480 80 80v80H520v240l-40 40-40-40v-240H240v-80l80-80v-280h-40v-80h400v80h-40v280Z"/>'] });
function wowDockSteps() {
  const ua = navigator.userAgent, lin = /linux/i.test(ua) && !/android/i.test(ua), mac = /mac/i.test(ua) && !/iphone|ipad/i.test(ua), win = /windows/i.test(ua);
  const ins = (typeof standalone !== 'undefined' && standalone);
  const first = ins ? [] : [typeof INSTALL !== 'undefined' && INSTALL ? 'Tap <b>Install Owestar</b> below. It opens in its own window.' : 'Install Owestar first: use the <b>install icon</b> in the address bar (Chrome or Edge), then open the app window.'];
  if (lin) return first.concat(['Tap <b>Pin it for me</b> below. It saves a small file called <b>owestar-pin.sh</b>.', 'Open a terminal and run <code>sh ~/Downloads/owestar-pin.sh</code>. It adds Owestar to your apps and pins it to the dock. Nothing is installed except a launcher and an icon.', 'Prefer to do it by hand? Open Owestar in its own window, right-click its icon, and choose <b>Add to Favorites</b> or <b>Pin to Dock</b>.']);
  if (mac) return first.concat(['Right-click the Owestar icon in the Dock.', 'Choose <b>Options</b>, then <b>Keep in Dock</b>.', 'Safari: <b>File, Add to Dock</b> does both steps at once.']);
  if (win) return first.concat(['Right-click the Owestar icon in the taskbar.', 'Choose <b>Pin to taskbar</b>.']);
  return first.concat(['Open Owestar in its own window, then pin its icon from your dock or taskbar.']);
}
function wowDockOpen() {
  const lin = /linux/i.test(navigator.userAgent) && !/android/i.test(navigator.userAgent);
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Pin to dock" style="max-width:440px"><div class="mhd">${ms('push_pin', 20)}<b class="grow">Pin Owestar to your dock</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close', 18)}</button></div><div class="mbd"><ol style="margin:0 0 14px;padding-left:20px;display:grid;gap:8px;line-height:1.45">${wowDockSteps().map(x => `<li>${x}</li>`).join('')}</ol>${typeof INSTALL !== 'undefined' && INSTALL ? `<button class="gbtn pro" data-a="hinstall" style="width:100%;justify-content:center;margin-bottom:8px">Install Owestar</button>` : ''}${lin ? `<button class="gbtn" data-w="dockfile" style="width:100%;justify-content:center">Pin it for me (download script)</button>` : ''}</div></div></div>` };
  render();
}
function wowDockScript() {
  const o = location.origin, u = o + '/app/', L = [
    '#!/bin/sh', '# Owestar: puts the app in your applications list and pins it to the GNOME dock.', 'U="' + u + '"', 'A="$HOME/.local/share/applications"', 'I="$HOME/.local/share/icons"',
    'mkdir -p "$A" "$I"', 'curl -fsSL "' + o + '/app/icon-512.png" -o "$I/owestar-web.png" || true',
    'B=""; for b in google-chrome google-chrome-stable chromium chromium-browser microsoft-edge brave-browser; do if command -v $b >/dev/null 2>&1; then B=$b; break; fi; done',
    'if [ -z "$B" ]; then echo "Please install Google Chrome or Chromium first."; exit 1; fi',
    'cat > "$A/owestar-web.desktop" <<EOF', '[Desktop Entry]', 'Type=Application', 'Name=Owestar', 'Comment=Everyone square, every time.', 'Exec=$B --class=owestar-web --app=$U', 'Icon=$I/owestar-web.png',
    'Terminal=false', 'Categories=Office;Finance;', 'StartupWMClass=owestar-web', 'Actions=quick;scan;settle;', '',
    '[Desktop Action quick]', 'Name=Quick add', 'Exec=$B --class=owestar-web --app=$U#quickadd', '',
    '[Desktop Action scan]', 'Name=Scan a receipt', 'Exec=$B --class=owestar-web --app=$U#scan', '',
    '[Desktop Action settle]', 'Name=Settle up', 'Exec=$B --class=owestar-web --app=$U#settle', 'EOF',
    'update-desktop-database "$A" 2>/dev/null || true',
    'if command -v gsettings >/dev/null 2>&1; then',
    '  python3 -c "import subprocess,ast;g=subprocess.check_output([\'gsettings\',\'get\',\'org.gnome.shell\',\'favorite-apps\'],text=True).strip();l=ast.literal_eval(g[g.index(\'[\'):]);x=\'owestar-web.desktop\';l+=[x] if x not in l else [];subprocess.call([\'gsettings\',\'set\',\'org.gnome.shell\',\'favorite-apps\',str(l)])" && echo "Owestar is pinned to your dock."',
    'fi', 'echo "Done. Open Owestar from your dock or the Activities search."', ''];
  return L.join('\n');
}
function wowDockFile() {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([wowDockScript()], { type: 'text/x-shellscript' })); a.download = 'owestar-pin.sh'; document.body.appendChild(a); a.click(); a.remove();
  say('Saved owestar-pin.sh. Run it once with: sh ~/Downloads/owestar-pin.sh', undefined, { icon: 'push_pin', noUndo: true });
}
{ const _i = typeof installSettings === 'function' ? installSettings : null;
  if (_i) installSettings = function () { const h = _i.apply(this, arguments) || ''; if (typeof DESK !== 'undefined' && DESK) return h; if (/iphone|ipad/i.test(navigator.userAgent) || /android/i.test(navigator.userAgent)) return h;
    const row = `<div class="setrow"><div class="si" style="--c:#5E43C8">${ms('push_pin')}</div><div class="grow"><div class="st">Pin to your dock</div><div class="sd">Opens Owestar in one click from your dock or taskbar. Steps for your computer.</div></div><button class="gbtn sm pro" data-w="dock">Pin to dock</button></div>`;
    return h.includes('class="card setgroup">') ? h.replace('class="card setgroup">', 'class="card setgroup">' + row) : h + `<div class="sec">Dock</div><div class="card setgroup">${row}</div>`; }; }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-w=dock],[data-w=dockfile]'); if (!b) return; e.preventDefault(); e.stopPropagation(); if (b.dataset.w === 'dock') wowDockOpen(); else wowDockFile(); }, true);
