// Quality of life and store readiness: a privacy cover for the app switcher, Restore purchases, Share Owestar,
// and the store-build mode (inside the App Store / Play apps the upgrade buttons are hidden, because Apple and Google
// require their own payment there. People who already have Pro or Max still unlock it by signing in or with their key).
const STORE_BUILD = !!((window.Capacitor && (typeof Capacitor.isNativePlatform === 'function' ? Capacitor.isNativePlatform() : Capacitor.platform && Capacitor.platform !== 'web')) || window.__STORE_BUILD);
if (STORE_BUILD) document.documentElement.classList.add('store');
function qolRow(icon, c, title, desc, btn) { return `<div class="setrow"><div class="si" style="--c:${c}">${ms(icon)}</div><div class="grow"><div class="st">${title}</div><div class="sd">${desc}</div></div>${btn}</div>`; }
function qolSettings() {
  const cover = S.settings.cover === true;
  return `<div class="sec">More</div><div class="card setgroup">
    ${qolRow('visibility_off', '#5E5CE6', 'Hide balances when you switch apps', 'Shows a plain screen in the app switcher so nobody can peek at your numbers.', `<button class="toggle" data-a="qolcover" aria-pressed="${cover}" aria-label="Hide balances when you switch apps"><i></i></button>`)}
    ${qolRow('settings_backup_restore', '#2F7BFF', 'Restore purchases', 'Already have Pro or Max? Checks your account and unlocks it on this device.', '<button class="gbtn sm" data-a="qolrestore">Restore</button>')}
    ${qolRow('ios_share', '#1FAF6A', 'Share Owestar', 'Send friends a link so they can split bills with you.', '<button class="gbtn sm" data-a="qolshare">Share</button>')}
    ${qolRow('support_agent', '#C08A00', 'Help and feedback', 'Guides, answers, and a way to reach a person.', '<button class="gbtn sm" data-a="qolhelp">Open</button>')}
    ${qolRow('info', '#6B6A74', 'About', `Owestar ${esc(typeof APP_VERSION !== 'undefined' ? APP_VERSION : '')}. Made so everyone ends up square.`, '')}
  </div>`;
}
{ const _is = installSettings; installSettings = function () { return _is.apply(this, arguments) + qolSettings(); }; }
{ const _hc = healthClick; healthClick = function (a, t) {
  if (a === 'qolcover') { S.settings.cover = !S.settings.cover; save(); render(); return true; }
  if (a === 'qolrestore') { if (typeof refreshPro === 'function') refreshPro(false); say('Checking your account…'); return true; }
  if (a === 'qolshare') { const url = (typeof OWESTAR_SITE !== 'undefined' ? OWESTAR_SITE : OWESTAR_HOME) + '/', text = 'Split bills, rent and trips with me on Owestar. Everyone square, every time.';
    if (navigator.share) navigator.share({ title: 'Owestar', text, url }).catch(() => {}); else { try { navigator.clipboard.writeText(text + ' ' + url); say('Link copied'); } catch (e) { say(url); } } return true; }
  if (a === 'qolhelp') { window.open(OWESTAR_HOME + '/help.html', '_blank', 'noopener'); return true; }
  return _hc.apply(this, arguments);
}; }
// privacy cover: when the app is hidden (app switcher, locked screen) show a plain screen, or always when app lock is on
function qolCover(on) {
  let c = document.getElementById('qolcover');
  if (!on) { c?.remove(); return; }
  if (c) return;
  c = document.createElement('div'); c.id = 'qolcover';
  c.innerHTML = (typeof owMark === 'function' ? owMark(54) : '');
  document.body.appendChild(c);
}
document.addEventListener('visibilitychange', () => { const lockOn = !!S.settings.lock; qolCover(document.hidden && (S.settings.cover === true || lockOn)); });
window.addEventListener('pagehide', () => { if (S.settings.cover === true) qolCover(true); });
window.addEventListener('pageshow', () => qolCover(false));
// store builds: no upgrade or checkout buttons (restoring and key entry stay)
if (STORE_BUILD) {
  startCheckout = function () { say('Your plan unlocks here once it is active on your account. Use Restore purchases in Settings.'); };
  openPortal = function () { say('Manage your plan from the account you bought it with.'); };
}
