/* Owestar growth: anonymous usage stats through PostHog, so we can see where people get stuck and which screens lead to Pro.
   OPT-IN: nothing is sent until the person says yes (one friendly question after they have really used the app; Settings
   has the switch and a "See what is sent" list). The stats say WHICH screen or feature, never WHAT: no names, amounts,
   descriptions, messages, group names or who owes whom. Events and fields are on a fixed list below; anything else is dropped.
   There is no account, no advertising id, no IP (PostHog is told not to keep it) and no person profile.
   Dormant until OWESTAR_POSTHOG.key is filled (python3 desk/tools/set_posthog.py phc_...): then no question is asked and nothing is sent. */
(() => {
  const CFG = (navigator.webdriver && window.__PH_CFG) || (typeof OWESTAR_POSTHOG !== 'undefined' ? OWESTAR_POSTHOG : null) || {};
  const READY = !!(CFG.key && /^phc_[A-Za-z0-9]{16,}$/.test(CFG.key));
  const HOST = String(CFG.host || 'https://us.i.posthog.com').replace(/\/+$/, '');
  const EVENTS = new Set(['app_open', 'screen', 'expense_added', 'group_created', 'friend_added', 'settled', 'paywall', 'checkout_start', 'purchase', 'voice_used', 'receipt_scanned', 'invite_shared', 'material_set', 'feature']);
  const FIELDS = new Set(['screen', 'feature', 'plan', 'tier', 'via', 'trial', 'material', 'engine', 'ok', 'n']);
  const LSQ = 'owestar.ph.q', LSID = 'owestar.ph.id';
  const PH = window.PH = { q: [], recent: [], timer: 0, last: '', counts: null };
  try { PH.q = JSON.parse(localStorage.getItem(LSQ) || '[]').slice(-100); } catch (e) { PH.q = []; }

  const allowed = () => !(navigator.webdriver && !window.__PH_TEST);
  const phOn = () => READY && S.settings.stats === true && allowed();
  const anonId = () => { try { let i = localStorage.getItem(LSID); if (!i) { i = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem(LSID, i); } return i; } catch (e) { return 'anon'; } };
  const platform = () => window.ReactNativeWebView ? (window.__PLAT || 'native') : (typeof DESK !== 'undefined' && DESK ? 'desktop' : 'web');
  const tier = () => { try { return isMax() ? 'max' : isPro() ? 'pro' : 'free'; } catch (e) { return 'free'; } };
  const keep = () => { try { localStorage.setItem(LSQ, JSON.stringify(PH.q.slice(-100))); } catch (e) { } };
  // only short codes and small numbers survive; free text cannot get out even by mistake
  const val = v => typeof v === 'number' ? (isFinite(v) ? Math.max(0, Math.min(1e6, Math.round(v))) : 0) : typeof v === 'boolean' ? v : /^[a-z0-9_.:-]{1,32}$/i.test(String(v)) ? String(v) : null;

  function phTrack(name, props) {
    if (!phOn() || !EVENTS.has(name)) return;
    const p = { $process_person_profile: false, $ip: null, $lib: 'owestar', app_version: typeof WEB_VERSION !== 'undefined' ? WEB_VERSION : '', platform: platform(), tier: tier() };
    Object.entries(props || {}).forEach(([k, v]) => { if (FIELDS.has(k)) { const c = val(v); if (c !== null) p[k] = c; } });
    const ev = { event: name, properties: p, distinct_id: anonId(), timestamp: new Date().toISOString() };
    PH.q.push(ev); PH.recent.push({ event: name, properties: Object.fromEntries(Object.entries(p).filter(([k]) => !k.startsWith('$'))), at: Date.now() }); PH.recent = PH.recent.slice(-12);
    keep(); clearTimeout(PH.timer); PH.timer = setTimeout(() => phFlush(false), 6000);
  }
  function phFlush(beacon) {
    if (!phOn() || !PH.q.length) return;
    const batch = PH.q.splice(0, 50), body = JSON.stringify({ api_key: CFG.key, batch }); keep();
    const url = HOST + '/batch/';
    if (beacon && navigator.sendBeacon) { try { if (navigator.sendBeacon(url, new Blob([body], { type: 'text/plain' }))) return; } catch (e) { } }
    fetch(url, { method: 'POST', headers: { 'content-type': 'text/plain' }, body, keepalive: true, credentials: 'omit' })
      .then(r => { if (r.status >= 500) throw 0; }).catch(() => { PH.q = batch.concat(PH.q).slice(-100); keep(); });
  }
  window.phTrack = phTrack; window.phOn = phOn; window.phFlush = phFlush;
  document.addEventListener('visibilitychange', () => { if (document.hidden) phFlush(true); });
  window.addEventListener('pagehide', () => phFlush(true));
  setInterval(() => phFlush(false), 60000);

  // ---- what we watch: screens, the first useful actions, and the path to Pro ----
  const SCREENS = new Set(['home', 'group', 'owe', 'rent', 'total', 'chat', 'chats', 'settings', 'pro', 'welcome', 'scan', 'cal', 'board', 'friends', 'saver']);
  { const _go = go; go = function (r) { const out = _go.apply(this, arguments); try { const s = r && r.v; if (s && SCREENS.has(s) && s !== PH.last) { PH.last = s; phTrack('screen', { screen: s }); } } catch (e) { } return out; }; }
  { const _np = needPro; needPro = function (f) { const ok = _np.apply(this, arguments); if (!ok) { try { phTrack('paywall', { feature: f, tier: (typeof PRO_WHY !== 'undefined' && PRO_WHY[f] && PRO_WHY[f][3]) || 'pro' }); } catch (e) { } } return ok; }; }
  { const _sc = startCheckout; startCheckout = function (w) { try { phTrack('checkout_start', { plan: w === 'max' ? 'max' : 'pro' }); } catch (e) { } return _sc.apply(this, arguments); }; }
  { const _wp = welcomePro; welcomePro = function () { try { phTrack('purchase', { plan: isMax() ? 'max' : 'pro', trial: S.pro && S.pro.status === 'trialing' }); phFlush(false); } catch (e) { } return _wp.apply(this, arguments); }; }
  // count what exists, and when a number goes up, that is the event (works for every way of adding: form, quick add, voice, scan, Pip, import)
  const tally = () => { let e = 0, s = 0; S.groups.forEach(g => (g.expenses || []).forEach(x => { if (x.settle) s++; else e++; })); return { e, s, g: S.groups.length, f: S.friends.length }; };
  PH.counts = tally(); PH.via = 'manual';
  { const _save = save; save = function () {
    const r = _save.apply(this, arguments);
    try { if (phOn() || READY) { const c = tally(), o = PH.counts; PH.counts = c;
      if (c.e > o.e) { phTrack('expense_added', { via: PH.via, n: Math.min(9, c.e - o.e) }); PH.via = 'manual'; maybeAsk(); }
      if (c.s > o.s) phTrack('settled'); if (c.g > o.g) phTrack('group_created'); if (c.f > o.f) phTrack('friend_added'); } } catch (e) { }
    return r; }; }
  setTimeout(() => { try { phTrack('app_open'); } catch (e) { } }, 1500);

  // ---- asking, once, and only after real use ----
  function maybeAsk(tries) {
    try {
      if (!READY || S.settings.stats !== undefined || S.settings.statsAsked || !allowed()) return;
      if (typeof isSample === 'function' && isSample()) return;
      if (tally().e < 2 || route.v === 'welcome') return;
      if (modal || sheet) { if ((tries || 0) < 6) setTimeout(() => maybeAsk((tries || 0) + 1), 3000); return; }      // never on top of something the person is doing
      S.settings.statsAsked = Date.now(); save();
      setTimeout(() => { if (modal || sheet) { S.settings.statsAsked = 0; return maybeAsk(3); } wowOpen(() => wowModal('Help make Owestar better', `${wowHead('insights', 'Help make Owestar better?')}
        <div class="mbd"><p class="muted" style="margin:0 0 10px">Share anonymous usage, like which screens get used and where people get stuck. We never see names, amounts, messages or who owes whom, and nothing leaves your phone unless you say yes.</p>
        <p class="faint" style="margin:0 0 14px">You can change this any time in Settings > More.</p></div>
        <div class="mft"><button class="gbtn" data-gr="no">No thanks</button><span class="grow"></span><button class="gbtn pro" data-gr="yes">Share anonymous usage</button></div>`, 420)); }, 1200);
    } catch (e) { }
  }
  setTimeout(maybeAsk, 12000);

  // ---- Settings > More ----
  const phRow = () => !READY ? '' : qolRow('insights', '#5E43C8', 'Share anonymous usage', 'Helps us fix what gets in your way. Counts screens and features only: never names, amounts, messages or who owes whom.',
    `<button class="gbtn sm" data-gr="view">See what is sent</button><button class="toggle" data-gr="toggle" aria-pressed="${S.settings.stats === true}" aria-label="Share anonymous usage"></button>`);
  { const _qs = qolSettings; qolSettings = function () { const h = _qs.apply(this, arguments), r = phRow(); return r ? h.replace(/(<div class="sec">More<\/div><div class="card setgroup">)/, '$1' + r) : h; }; }

  window.addEventListener('click', ev => {
    const t = ev.target.closest && ev.target.closest('[data-gr]'); if (!t) return;
    ev.preventDefault(); ev.stopPropagation();
    const a = t.dataset.gr;
    if (a === 'yes') { S.settings.stats = true; save(); modal = null; render(); say('Thank you. You can switch this off in Settings.'); phTrack('app_open'); }
    else if (a === 'no') { S.settings.stats = false; save(); modal = null; render(); }
    else if (a === 'toggle') { const on = !(S.settings.stats === true); S.settings.stats = on; if (!on) { PH.q = []; PH.recent = []; keep(); try { localStorage.removeItem(LSID); } catch (e) { } } save(); render(); say(on ? 'Anonymous usage is on' : 'Anonymous usage is off. Nothing more is sent.'); }
    else if (a === 'view') {
      const rows = PH.recent.slice().reverse().map(r => `<div class="phrow"><b>${esc(r.event)}</b><span class="faint">${esc(Object.entries(r.properties).filter(([k]) => !['app_version', 'platform'].includes(k)).map(([k, v]) => k + ': ' + v).join(' · '))}</span></div>`).join('');
      wowOpen(() => wowModal('What is sent', `${wowHead('visibility', 'What is sent')}
        <div class="mbd"><p class="muted" style="margin:0 0 10px">Only events like these, with a random code that is not linked to you. ${S.settings.stats === true ? '' : 'Nothing is sent while this is off.'}</p>
        <div class="phlist">${rows || '<div class="faint">Nothing yet. Use the app a little and look again.</div>'}</div></div>
        <div class="mft"><span class="grow"></span><button class="gbtn pro" data-a="closemodal">Done</button></div>`, 440));
    }
  }, true);
  const css = document.createElement('style'); css.textContent = '.phlist{display:grid;gap:6px;max-height:44vh;overflow:auto;margin-bottom:12px}.phrow{display:flex;flex-direction:column;gap:1px;padding:8px 10px;border-radius:10px;background:color-mix(in srgb,var(--p) 7%,transparent);font-size:13px}.phrow b{font-weight:650}';
  document.head.appendChild(css);
})();
