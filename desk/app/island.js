// Owestar Island: a black pill that grows out of the iPhone Dynamic Island, hangs under the notch on older iPhones,
// and sits as a notch tab at the top of the Mac window. Shows your balance, flashes confirmations, opens quick actions.
// Display only: it never changes data. Setting: S.settings.island = 'auto' (default) | 'on' | 'off'.
(function () {
  const CSS = `
.owi{position:fixed;left:50%;top:var(--owi-top,0);z-index:9500;transform:translateX(-50%);box-sizing:border-box;background:#000;color:#fff;overflow:hidden;cursor:pointer;
  width:var(--owi-w);height:var(--owi-h);border-radius:var(--owi-r);font:500 13px/1 "DM Sans",system-ui,-apple-system,sans-serif;-webkit-tap-highlight-color:transparent;-webkit-app-region:no-drag;
  transition:width .5s cubic-bezier(.22,1.28,.36,1),height .5s cubic-bezier(.22,1.28,.36,1),border-radius .5s cubic-bezier(.22,1.28,.36,1),opacity .3s;outline:none;user-select:none}
.owi.island{--owi-top:11px;--owi-w:236px;--owi-h:37px;--owi-r:20px}
.owi.island.flash{--owi-w:304px}
.owi.island.open{--owi-w:min(374px,calc(100vw - 16px));--owi-h:196px;--owi-r:38px}
.owi.tab{--owi-top:0px;--owi-w:136px;--owi-h:28px;--owi-r:0 0 16px 16px}
.owi.tab.flash{--owi-w:216px}
.owi.tab.open{--owi-w:min(374px,calc(100vw - 16px));--owi-h:196px;--owi-r:0 0 34px 34px}
.owi.hidden{opacity:0;pointer-events:none}
.owi:focus-visible{box-shadow:0 0 0 2px #8A55FC}
.owi-c{position:absolute;inset:0 0 auto 0;height:var(--owi-ch,37px);display:flex;align-items:center;justify-content:space-between;padding:0 12px;gap:10px;transition:opacity .2s}
.owi.tab .owi-c{--owi-ch:28px;justify-content:center}
.owi.open .owi-c{opacity:0;pointer-events:none}
.owi-m{display:flex;align-items:center;flex:none}
.owi-gap{flex:0 0 118px}.owi.tab .owi-gap{display:none}
.owi-r{font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:108px}
.owi.tab .owi-r{max-width:96px;margin-left:8px}
.owi-r.pos{color:#4CC38A}.owi-r.neg{color:#F0845A}
.owi.flash .owi-r{color:#fff;max-width:170px}
.owi.flash .owi-m{animation:owipop .5s cubic-bezier(.22,1.28,.36,1)}
@keyframes owipop{from{transform:scale(.6)}to{transform:scale(1)}}
.owi-x,.owi-act{opacity:0;pointer-events:none;transition:opacity .15s}
.owi-x{position:absolute;left:0;right:148px;top:0;padding:54px 0 18px 22px}
.owi.tab .owi-x{padding-top:40px}
.owi.open .owi-x,.owi.open .owi-act{opacity:1;pointer-events:auto;transition:opacity .3s .12s}
.owi-lab{font-size:12px;color:#A9A6B4;margin-bottom:2px}
.owi-amt{font-size:34px;font-weight:500;letter-spacing:-.05em;font-variant-numeric:tabular-nums;line-height:1.05}
.owi-amt small{font-size:.5em;opacity:.6;margin-left:1px;vertical-align:.45em}
.owi-bar{display:flex;gap:3px;height:4px;margin:10px 0 8px}.owi-bar i{display:block;height:4px;min-width:4px;border-radius:2px}
.owi-bar .pos{background:#4CC38A}.owi-bar .neg{background:#F0845A}
.owi-st{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12.5px;color:#A9A6B4}.owi-st b{color:#fff;font-weight:600;margin-left:4px;font-variant-numeric:tabular-nums}
.owi-act{position:absolute;right:16px;top:52px;display:flex;flex-direction:column;gap:6px}.owi.tab .owi-act{top:40px}
.owi-act button{all:unset;box-sizing:border-box;cursor:pointer;height:34px;padding:0 14px;border-radius:17px;background:#1c1c21;color:#fff;font:600 13px/34px "DM Sans",system-ui,sans-serif;text-align:center;min-width:104px;transition:transform .2s cubic-bezier(.22,1.28,.36,1),background .15s}
.owi-act button:first-child{background:linear-gradient(135deg,#8A55FC,#4DA8FE)}
.owi-act button:active{transform:scale(.95)}.owi-act button:focus-visible{box-shadow:0 0 0 2px #fff}
.owi .owimark{display:inline-flex;height:20px}.owi .owimark svg{height:20px;width:auto}
/* Browser phone window, iPhone 15 Pro only: sits invisibly on the real island, grows into the Owestar pill when the pointer rests on it, opens fully after a moment or a click. */
.owi.island.owf{--owi-w:124px;--owi-h:36px;--owi-r:19px;pointer-events:auto;z-index:9600}
.owi.island.owf .owi-c{opacity:0}
.owi.island.owf.peek,.owi.island.owf.flash{--owi-w:236px;--owi-h:37px}
.owi.island.owf.flash{--owi-w:304px}
.owi.island.owf.peek .owi-c,.owi.island.owf.flash .owi-c{opacity:1;transition:opacity .25s .08s}
.owi.island.owf.open{--owi-w:min(374px,calc(100vw - 16px));--owi-h:196px;--owi-r:38px}
.owi.island.owf.open .owi-c{opacity:0}
@media(prefers-reduced-motion:reduce){.owi,.owi-c,.owi-x{transition:none}.owi.flash .owi-m{animation:none}}
`;
  let host = null, doc = document, el = null, mode = null, flashT = 0, autoT = 0, built = false, probeH = 0;

  function measureTop() {
    try { const p = document.createElement('div'); p.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none'; document.body.appendChild(p); const h = p.offsetHeight; p.remove(); return h; } catch (e) { return 0; }
  }
  function detect() {
    if (window.__FRAME && window.__FRAME.island) return { mode: 'island', host: document.body, doc: document, frame: true };
    // Phone preview shell (same origin): the pill is drawn on the shell's screen, over its simulated Dynamic Island.
    try {
      if (window.parent !== window) {
        const ds = window.parent.document.querySelector('.dev-screen');
        if (ds && !window.parent.document.querySelector('.dev.land, .land .dev-screen') && window.__PLAT !== 'android' && !/plat-and/.test(document.documentElement.className + document.body.className)) {
          const isl = window.parent.document.querySelector('.sbar .isl');
          if (isl && isl.style.width === '124px') return { mode: 'island', host: ds, doc: window.parent.document, preview: true };
        }
        if (ds) return null;
      }
    } catch (e) { /* cross-origin: fall through */ }
    if (typeof DESK !== 'undefined' && DESK && typeof PLATFORM !== 'undefined' && PLATFORM === 'darwin') return { mode: 'tab', host: document.body, doc: document };
    probeH = measureTop();
    if (/iP(hone|od)/.test(navigator.userAgent) && probeH >= 51) return { mode: 'island', host: document.body, doc: document };
    if (/iP(hone|od)/.test(navigator.userAgent) && probeH >= 40) return { mode: 'tab', host: document.body, doc: document };
    if (S.settings && S.settings.island === 'on') return { mode: matchMedia('(max-width:700px)').matches ? 'island' : 'tab', host: document.body, doc: document };
    return null;
  }
  const setting = () => (S.settings && S.settings.island) || 'auto';
  function data() {
    const { ot, dt, nt } = allTotals();
    const net = Object.values(nt).reduce((a, b) => a + b, 0), a = Object.values(dt).reduce((x, y) => x + y, 0), b = Object.values(ot).reduce((x, y) => x + y, 0);
    const single = Object.keys({ ...dt, ...ot }).length <= 1;
    return { net, a, b, single, dt, ot, nt };
  }
  const money = o => totals(Object.fromEntries(Object.entries(o).map(([c, v]) => [c, Math.abs(v)])));
  function short(s) { return s.replace(/([.,]\d{2})(?!.*\d)/, ''); }
  function view() {
    const d = data(), cls = d.net > 0 ? 'pos' : d.net < 0 ? 'neg' : '';
    const full = d.net ? money(d.nt) : 'Square', sign = d.net > 0 ? '+' : d.net < 0 ? '−' : '';
    const m = full.match(/^(.*?)(\d[\d,]*)([.,]\d{2})?$/), big = m && d.net ? `${esc(m[1])}${esc(m[2])}<small>${esc(m[3] || '')}</small>` : esc(full);
    return `<div class="owi-c"><span class="owi-m owimark">${typeof owMark === 'function' ? owMark(20, true) : ''}</span><span class="owi-gap"></span><span class="owi-r ${cls}" data-owi="r">${d.net ? sign + esc(short(full)) : 'Square'}</span></div>
<div class="owi-x"><div class="owi-lab">${d.net > 0 ? 'You’re owed overall' : d.net < 0 ? 'You owe overall' : 'Everyone square'}</div><div class="owi-amt">${big}</div>
${d.single && d.a + d.b > 0 ? `<div class="owi-bar"><i class="pos" style="flex:${d.a}"></i><i class="neg" style="flex:${d.b}"></i></div>` : '<div style="height:22px"></div>'}
<div class="owi-st"><span>Owed<b>${esc(short(totals(d.dt)))}</b></span><span>You owe<b>${esc(short(totals(d.ot)))}</b></span></div></div>
<div class="owi-act"><button data-oi="add">Add expense</button><button data-oi="settle">Settle up</button><button data-oi="scan">Scan a bill</button></div>`;
  }
  function press(a) { const app = document.getElementById('app'); if (!app) return; const b = document.createElement('button'); b.dataset.a = a; b.hidden = true; app.appendChild(b); b.click(); b.remove(); }
  function collapse() { if (!el) return; el.classList.remove('open'); el.setAttribute('aria-expanded', 'false'); clearTimeout(autoT); }
  function toggle(open) {
    if (!el) return; open = open === undefined ? !el.classList.contains('open') : open;
    el.classList.toggle('open', open); el.setAttribute('aria-expanded', String(open)); clearTimeout(autoT);
    if (open) { refresh(); autoT = setTimeout(collapse, 9000); }
    if (typeof haptic === 'function') haptic('tap');
  }
  function build() {
    const cfg = detect(); if (!cfg || setting() === 'off') return false;
    doc = cfg.doc; host = cfg.host; mode = cfg.mode;
    if (!doc.getElementById('owi-css')) { const s = doc.createElement('style'); s.id = 'owi-css'; s.textContent = CSS; doc.head.appendChild(s); }
    el = doc.createElement('div'); el.className = 'owi ' + mode; el.setAttribute('role', 'button'); el.tabIndex = 0; el.setAttribute('aria-label', 'Owestar balance'); el.setAttribute('aria-expanded', 'false');
    if (cfg.preview) el.style.position = 'absolute';
    host.appendChild(el); built = true; refresh();
    if (cfg.frame) frameHover();
    el.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-oi]');
      if (b) { e.stopPropagation(); const k = b.dataset.oi; collapse(); if (k === 'add') press('quickadd'); else if (k === 'settle') go({ v: 'owe' }); else if (k === 'scan') press('scan'); return; }
      toggle();
    });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } if (e.key === 'Escape') collapse(); });
    doc.addEventListener('pointerdown', e => { if (el && el.classList.contains('open') && !el.contains(e.target)) collapse(); }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') collapse(); });
    return true;
  }
  // Pointer rests on the island: peek, then open. Leaving closes it again unless it was clicked open.
  let hoverT = 0, leaveT = 0, pinned = false;
  const tell = on => { try { window.top.postMessage({ owestar: 'island', active: !!on }, '*'); } catch (e) { /* ignore */ } };
  function frameHover() {
    el.classList.add('owf');
    el.addEventListener('pointerenter', e => {
      if (e.pointerType === 'touch') return; clearTimeout(leaveT); el.classList.add('peek'); tell(true);
      clearTimeout(hoverT); hoverT = setTimeout(() => { if (el.matches(':hover')) { refresh(); el.classList.add('open'); el.setAttribute('aria-expanded', 'true'); } }, 650);
    });
    el.addEventListener('pointerleave', () => {
      clearTimeout(hoverT); clearTimeout(leaveT);
      leaveT = setTimeout(() => { if (pinned) return; el.classList.remove('open', 'peek'); el.setAttribute('aria-expanded', 'false'); tell(false); }, 260);
    });
    el.addEventListener('click', e => {
      if (e.target.closest && e.target.closest('[data-oi]')) { pinned = false; el.classList.remove('peek'); tell(false); return; }   // an action: the normal handler closes it
      e.stopImmediatePropagation(); e.preventDefault();
      if (!el.classList.contains('open')) { refresh(); el.classList.add('open', 'peek'); el.setAttribute('aria-expanded', 'true'); }
      pinned = true; tell(true);
    }, true);
    document.addEventListener('pointerdown', e => { if (pinned && !el.contains(e.target)) { pinned = false; el.classList.remove('open', 'peek'); tell(false); } }, true);
  }
  function refresh() {
    if (!built || !el) return;
    const flashing = el.classList.contains('flash'), keep = flashing ? el.querySelector('[data-owi=r]') : null, msg = keep ? keep.textContent : null;
    const html = view(); if (html === el._h && !flashing) return; el._h = html;
    el.innerHTML = html;
    if (flashing && msg) el.querySelector('[data-owi=r]').textContent = msg;
  }
  function flash(msg) {
    if (!built || !el || el.classList.contains('open') || !msg) return;
    el.classList.add('flash'); const r = el.querySelector('[data-owi=r]'); if (r) { r.className = 'owi-r'; r.textContent = String(msg).replace(/\s+/g, ' ').slice(0, 26); }
    clearTimeout(flashT); flashT = setTimeout(() => { el && el.classList.remove('flash'); refresh(); }, 2600);
  }
  function sync() {
    const land = !!(el && host && host.closest && host.closest('.land')), want = setting() !== 'off' && !land && !(typeof route !== 'undefined' && (route.v === 'welcome')) && !document.getElementById('saver');
    if (!built) { if (want && !build()) return; }
    if (!el) return; el.classList.toggle('hidden', !want);
    // app headers keep clear of the pill on the notch tab
    document.documentElement.classList.toggle('has-island', built && want);
    if (!el.classList.contains('open') && !el.classList.contains('flash')) refresh();
  }
  let raf = 0; const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(sync); };
  { const _r = render; render = function () { const r = _r.apply(this, arguments); later(); return r; }; }
  { const _s = say; say = function (msg) { const r = _s.apply(this, arguments); try { if (typeof msg === 'string') flash(msg); } catch (e) { /* ignore */ } return r; }; }
  // settings row
  // Offered only where the device has something to hug: a Dynamic Island, a notch, or the Mac app.
  const supported = () => { try { const c = detect(); if (c) return true; } catch (e) { /* ignore */ } return /iP(hone|od)/.test(navigator.userAgent) && (probeH >= 40 || (screen.width >= 390 && screen.height >= 844 && !!S.settings)); };
  window.islandSettingsRow = () => {
    if (!supported() && setting() !== 'off') return '';
    const on = setting() !== 'off';
    return `<div class="setrow"><div class="si" style="--c:#050611">${ms('bolt')}</div><div class="grow"><div class="st">${PLATFORM === 'darwin' && typeof DESK !== 'undefined' && DESK ? 'Notch tab' : 'Dynamic Island'}</div><div class="sd">A live pill by the ${PLATFORM === 'darwin' && typeof DESK !== 'undefined' && DESK ? 'top of the window' : 'Dynamic Island or notch'}. Tap it for your balance and quick actions.</div></div><button class="toggle" data-a="islandset" data-k="${on ? 'off' : 'auto'}" aria-pressed="${on}" aria-label="Dynamic Island"><i></i></button></div>`;
  };
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-a="islandset"]'); if (!t) return; e.stopPropagation();
    S.settings.island = t.dataset.k; save();
    if (el && setting() === 'off') { el.remove(); el = null; built = false; document.documentElement.classList.remove('has-island'); }
    render(); setTimeout(sync, 60);
  }, true);
  window.__owiDebug = () => ({ built, mode, probeH, cls: el && el.className });
  setTimeout(sync, 400); setInterval(sync, 1500);
  // settings row: after the appearance row, before Profile photo
  { const _st = settingsScreen; settingsScreen = function () { const h = _st.apply(this, arguments); if (typeof h !== 'string' || h.includes('Owestar Island')) return h; const i = h.indexOf('>Light or dark<'); if (i < 0) return h; const j = h.lastIndexOf('<div class="setrow"', i); return j < 0 ? h : h.slice(0, j) + window.islandSettingsRow() + h.slice(j); }; }
})();
