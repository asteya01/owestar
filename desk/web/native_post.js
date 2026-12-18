/* Runs LAST inside the phone shell (after the app's own scripts). Hooks the app's haptics, purchases and Settings to the phone. */
(function () {
  if (!window.ReactNativeWebView) return;
  var post = function (o) { try { window.ReactNativeWebView.postMessage(JSON.stringify(o)); } catch (e) {} };
  // Real haptics.
  haptic = function (kind) { if (S.settings && S.settings.haptics === false) return; post({ t: 'haptic', k: kind || 'tap' }); };
  // Purchases: the App Store / Google Play sheet opens on top of the app. The server is not asked: the store is the truth.
  function applyTier(tier, until) {
    var was = isPro();
    S.pro = S.pro || {}; if (!S.pro.id) S.pro.id = (typeof proIdNew === 'function' ? proIdNew() : 'native');
    Object.assign(S.pro, { pro: tier !== 'free', plan: tier === 'free' ? null : tier, status: tier === 'free' ? 'none' : 'active', until: until || (Date.now() + 366 * 864e5), trialUsed: true });
    save();
    if (!was && isPro()) { if (typeof proStopWaiting === 'function') proStopWaiting(); welcomePro(); } else render();
  }
  window.__nativeTier = applyTier;
  refreshPro = async function () {};
  startCheckout = async function (which) {
    var want = which === 'max' || which === 'pro' ? which : 'pro';
    var r = await window.__rpc('buy', { plan: want });
    if (r && r.ok) applyTier(r.tier, r.until); else if (r && r.error) say(r.error);
  };
  openPortal = function () { post({ t: 'manage' }); };
  var _hc = healthClick;
  healthClick = function (a, t) {
    if (a === 'qolrestore') { window.__rpc('restore').then(function (r) { if (r && r.ok) { applyTier(r.tier, r.until); say('Purchases restored'); } else say((r && r.error) || 'Nothing to restore yet.'); }); say('Checking the store…'); return true; }
    if (a === 'applock') { S.settings.appLock = !S.settings.appLock; save(); post({ t: 'lock', on: !!S.settings.appLock }); render(); return true; }
    return _hc.apply(this, arguments);
  };
  // Settings: Face ID / fingerprint lock, right next to the other privacy options.
  var _is = installSettings;
  installSettings = function () {
    var on = S.settings.appLock === true;
    return _is.apply(this, arguments) + '<div class="sec">App lock</div><div class="card setgroup"><div class="setrow"><div class="si" style="--c:#5E43C8">' + ms('lock') + '</div><div class="grow"><div class="st">Lock with Face ID or fingerprint</div><div class="sd">Asks every time you open Owestar. Your phone passcode works as the backup.</div></div><button class="toggle" data-a="applock" aria-pressed="' + on + '" aria-label="Lock with Face ID or fingerprint"></button></div></div>';
  };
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
