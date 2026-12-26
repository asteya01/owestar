/* Runs LAST inside the phone shell (after the app's own scripts). Hooks the app's haptics, purchases and Settings to the phone. */
(function () {
  if (!window.ReactNativeWebView) return;
  var post = function (o) { try { window.ReactNativeWebView.postMessage(JSON.stringify(o)); } catch (e) {} };
  // Real haptics.
  haptic = function (kind) { if (S.settings && S.settings.haptics === false) return; post({ t: 'haptic', k: kind || 'tap' }); };
  // Purchases: the App Store / Google Play sheet opens on top of the app. The server is not asked: the store is the truth.
  function applyTier(tier, until) {
    var was = isPro();
    S.pro = S.pro || {}; proId();
    Object.assign(S.pro, { pro: tier !== 'free', plan: tier === 'free' ? null : tier, status: tier === 'free' ? 'none' : 'active', until: until || (Date.now() + 366 * 864e5), trialUsed: true, src: tier === 'free' ? null : 'store' });
    save();
    if (!was && isPro()) { if (typeof proStopWaiting === 'function') proStopWaiting(); welcomePro(); } else render();
  }
  window.__nativeTier = applyTier;
  // Each customer is their own RevenueCat user (their Pro ID). The ID exists BEFORE the store sheet opens, so the purchase is theirs,
  // and the server learns about it (RevenueCat webhook + a quick "sync" ask), so Pro follows them to every device.
  function proId() { S.pro = S.pro || {}; if (!S.pro.id) { S.pro.id = typeof proIdNew === 'function' ? proIdNew() : 'n' + Math.random().toString(16).slice(2).padEnd(31, '0').slice(0, 31); save(); } return S.pro.id; }
  function serverSync(id) { try { var b = proServer().replace(/^ws/, 'http').replace(/\/+$/, ''); if (b) fetch(b + '/pro/rc/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: id }) }).catch(function () {}); } catch (e) {} }
  // What the store says now (cached, no store sheet). The store is the truth on this phone; the server fills in purchases made elsewhere
  // (the web, a license key, another device on the same account). When a subscription ends, Pro ends too.
  var syncing = false;
  refreshPro = async function () {
    if (syncing || !S.pro || !S.pro.id) return; syncing = true;
    try {
      var r = await window.__rpc('tier', { pid: S.pro.id });
      if (r && r.ok && r.tier && r.tier !== 'free') { if (!isPro() || S.pro.plan !== r.tier) applyTier(r.tier, r.until); else { S.pro.until = r.until || S.pro.until; S.pro.src = 'store'; save(); } return; }
      var j = null; try { j = await proApi('status?id=' + S.pro.id); } catch (e) { return; }
      if (j && j.pro) { var was = isPro(); Object.assign(S.pro, { pro: true, plan: j.plan, status: j.status, until: j.until, license: j.license || S.pro.license, src: 'server', trialUsed: true }); save(); if (!was) welcomePro(); else render(); }
      else if (r && r.configured && S.pro.pro && (S.pro.src === 'store' || S.pro.src === 'server')) applyTier('free');
    } finally { syncing = false; }
  };
  startCheckout = async function (which) {
    var want = which === 'max' || which === 'pro' ? which : 'pro', id = proId();
    if (window.phTrack) phTrack('checkout_start', { plan: want });
    var r = await window.__rpc('buy', { plan: want, pid: id });
    if (r && r.ok) { applyTier(r.tier, r.until); serverSync(id); } else if (r && r.error) say(r.error);
  };
  openPortal = function () { post({ t: 'manage' }); };
  var _hc = healthClick;
  healthClick = function (a, t) {
    if (a === 'qolrestore') { window.__rpc('restore', { pid: proId() }).then(function (r) { if (r && r.ok) { applyTier(r.tier, r.until); serverSync(S.pro.id); say('Purchases restored'); } else say((r && r.error) || 'Nothing to restore yet.'); }); say('Checking the store…'); return true; }
    if (a === 'applock') { S.settings.appLock = !S.settings.appLock; save(); post({ t: 'lock', on: !!S.settings.appLock }); render(); return true; }
    return _hc.apply(this, arguments);
  };
  // Settings: Face ID / fingerprint lock, right next to the other privacy options.
  var _is = installSettings;
  installSettings = function () {
    var on = S.settings.appLock === true;
    return _is.apply(this, arguments) + '<div class="sec">App lock</div><div class="card setgroup"><div class="setrow"><div class="si" style="--c:#5E43C8">' + ms('lock') + '</div><div class="grow"><div class="st">Lock with Face ID or fingerprint</div><div class="sd">Asks every time you open Owestar. Your phone passcode works as the backup.</div></div><button class="toggle" data-a="applock" aria-pressed="' + on + '" aria-label="Lock with Face ID or fingerprint"></button></div></div>';
  };
  setTimeout(function () { refreshPro(); }, 4000); setInterval(function () { refreshPro(); }, 6 * 36e5);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshPro(); });
  // Android back button: close what is open, then go back, then leave the app.
  window.__nativeBack = function () {
    try {
      if (typeof modal !== 'undefined' && modal) { modal = null; render(); return; }
      if (typeof sheet !== 'undefined' && sheet) { sheet = null; render(); return; }
      var b = document.querySelector('[data-a=back]'); if (b) { b.click(); return; }
      if (route && route.v !== 'home') { go({ v: 'home' }); return; }
    } catch (e) {}
    post({ t: 'exit' });
  };
  post({ t: 'ready' });
})();
