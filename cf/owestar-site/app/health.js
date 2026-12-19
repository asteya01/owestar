/* Owestar health: keeps the app useful when things go wrong.
   - Offline or flaky network: everything local keeps working, chats queue and resend, sync catches up.
   - Server outage: detected from failed connections and the server's /meta status; shown once, plainly.
   - Old app version: /meta says what's latest and what's the oldest still supported.
   - Damaged saved data: repaired or restored on start-up (see app.js), with tools in Settings. */

// The web app is always served fresh, so its version is the release it was built with (keep in step with desk/package.json).
const WEB_VERSION = '1.6.8';
const APP_VERSION = (DESK && DESK.version) || WEB_VERSION;
const cmpVer = (a, b) => { const x = String(a || '0').split('.').map(n => parseInt(n) || 0), y = String(b || '0').split('.').map(n => parseInt(n) || 0); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
const NET = { online: navigator.onLine !== false, server: 'unknown', fails: 0, meta: null, checked: 0, retryAt: 0, dismissed: {} };
const serverBase = () => (S.settings.chatServer || (S.sync && S.sync.server) || '').replace(/^ws/, 'http').replace(/\/+$/, '');

async function fetchT(url, opts = {}, ms = 8000) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...opts, signal: ctl.signal, cache: 'no-store' }); } finally { clearTimeout(t); }
}
async function checkMeta(force) {
  const base = serverBase(); if (!base || !NET.online) return;
  if (!force && Date.now() - NET.checked < 6e5) return;
  NET.checked = Date.now();
  try {
    const r = await fetchT(base + '/meta', {}, 7000); if (!r.ok) throw new Error(r.status);
    const before = JSON.stringify([NET.meta && NET.meta.message, updateState()]);
    NET.meta = await r.json(); setServer(NET.meta.status === 'outage' ? 'outage' : NET.meta.status === 'degraded' ? 'degraded' : 'ok');
    if (JSON.stringify([NET.meta.message, updateState()]) !== before) render();
  } catch (e) { serverFailed(); }
}
function setServer(s) { const was = NET.server; NET.server = s; if (s === 'ok' || s === 'degraded') NET.fails = 0; if (was !== s) healthChanged(was, s); }
// Called by chat and sync when a request to the server fails. A few failures in a row while online = outage.
function serverFailed() { if (!NET.online) return; NET.fails++; if (NET.fails >= 3 && NET.server !== 'outage') setServer('down'); }
function serverOk() { if (NET.server === 'down' || NET.server === 'unknown') setServer('ok'); NET.fails = 0; }
function healthChanged(was, now) {
  if ((was === 'down' || was === 'outage') && now === 'ok') { say('Owestar is back. Everything is catching up.'); retryEverything(); }
  render();
}
function retryEverything() {
  Object.values(CONN).forEach(cur => { cur.retry = 0; clearTimeout(cur.timer); });
  S.chats.forEach(c => { const cur = CONN[c.id]; if (!cur || cur.state !== 'open') connect(c); else flushOutbox(c); });
  if (window.syncNow) syncNow();
}
addEventListener('online', () => { NET.online = true; NET.fails = 0; NET.dismissed = {}; render(); retryEverything(); checkMeta(true); });
addEventListener('offline', () => { NET.online = false; render(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { NET.online = navigator.onLine !== false; checkMeta(); retryEverything(); } });
setInterval(() => checkMeta(), 6e5);

const updateState = () => {
  const m = NET.meta; if (!m) return null;
  if (!DESK) return null;   // the web app updates itself every time it opens, so no prompt
  if (m.min && cmpVer(APP_VERSION, m.min) < 0) return 'required';
  if (m.latest && cmpVer(APP_VERSION, m.latest) < 0) return 'available';
  return null;
};
function openDownload() {
  // the download page starts the right installer for this computer by itself (and falls back to Install if there isn't one)
  const url = (NET.meta && NET.meta.download) || (OWESTAR_SITE + '/download.html?auto=1');
  if (DESK && DESK.openExternal) DESK.openExternal(url); else window.open(url, '_blank', 'noopener');
}

// One banner at a time, the most important first. Each can be dismissed until the situation changes.
function healthBanner() {
  const b = (k, icon, cls, text, btns = '') => NET.dismissed[k] ? '' : `<div class="hbanner ${cls}" role="status">${ms(icon, 18)}<div class="grow">${text}</div>${btns}<button class="icon sm" data-a="hdismiss" data-k="${k}" aria-label="Dismiss">${ms('close', 16)}</button></div>`;
  const up = updateState();
  if (up === 'required') return b('upd-req', 'system_update', 'warn', `<b>Please update Owestar.</b> This version (${esc(APP_VERSION)}) is too old for Messages and sync. Your expenses are safe and still work.`, `<button class="gbtn sm pro" data-a="hupdate">Update</button>`);
  if (!NET.online) return b('offline', 'cloud_off', '', `<b>You're offline.</b> Keep adding expenses as normal. Messages and sync will catch up when you reconnect.`);
  if (NET.server === 'outage' || NET.server === 'degraded') return b('st-' + NET.server, 'error', NET.server === 'outage' ? 'warn' : '', `<b>${NET.server === 'outage' ? 'Owestar is having an outage.' : 'Some Owestar services are slow.'}</b> ${esc((NET.meta && NET.meta.message) || 'Your expenses are safe on this device. Messages will send once it’s fixed.')}`, NET.meta && NET.meta.statusPage ? `<button class="gbtn sm" data-a="hstatus">Status</button>` : '');
  if (NET.server === 'down') return b('down', 'wifi_tethering_error', 'warn', `<b>Can't reach Owestar right now.</b> Your expenses are safe on this device. Messages are waiting to send and will go automatically.`, `<button class="gbtn sm" data-a="hretry">Try again</button>`);
  if (up === 'available') return b('upd-' + NET.meta.latest, 'new_releases', 'info', `<b>Owestar ${esc(NET.meta.latest)} is available.</b> Update for the latest fixes.`, `<button class="gbtn sm pro" data-a="hupdate">Update</button>`);
  return '';
}

// ---------- installing the web app (dock, taskbar, home screen) ----------
let INSTALL = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL = e; if (route.v === 'settings') render(); if (/^#install/.test(location.hash) && !standalone) setTimeout(() => installApp(true), 50); });
addEventListener('appinstalled', () => { INSTALL = null; modal = null; render(); say('Owestar is installed. Find it with your other apps, and pin it to your dock or taskbar.', undefined, { icon: 'check', noUndo: true }); });
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) && !window.MSStream || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isSafariDesk = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent) && !isIOS;
// One tap: install the app right now where the browser allows it, otherwise show the two steps this browser needs.
function installApp(fromLink) {
  if (DESK || standalone) return;
  // Browsers only allow the install prompt after a real tap, so when we arrive from a link we show an Install button first.
  if (INSTALL && !fromLink) { const p = INSTALL; p.prompt().catch(() => {}); p.userChoice.finally(() => { INSTALL = null; render(); }); return; }
  const steps = isIOS ? ['Open Owestar in <b>Safari</b>.', 'Tap the <b>Share</b> button, then <b>Add to Home Screen</b>.', 'Tap <b>Add</b>. Owestar opens full screen from your home screen.']
    : isSafariDesk ? ['In the menu bar, choose <b>File</b>, then <b>Add to Dock</b>.', 'Tap <b>Add</b>. Owestar opens in its own window from your Dock.']
    : /android/i.test(navigator.userAgent) ? ['Tap the <b>⋮ menu</b> in Chrome.', 'Tap <b>Install app</b> (or <b>Add to Home screen</b>).', 'Owestar appears with your other apps, ready to pin.']
    : /firefox/i.test(navigator.userAgent) ? ['Firefox can\'t install web apps on computers.', 'Open Owestar in <b>Chrome</b> or <b>Edge</b> and tap Install, or <a href="' + esc(OWESTAR_SITE) + '/download.html">download the desktop app</a>.']
    : ['Look for the <b>install icon</b> at the right end of the address bar, or open the browser menu and choose <b>Install Owestar</b>.', 'Owestar opens in its own window and shows up in your taskbar or dock. Right-click it to pin.'];
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Install Owestar" style="max-width:440px"><div class="mhd">${ms('install_desktop', 20)}<b class="grow">Install Owestar</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close', 18)}</button></div><div class="mbd"><div style="display:flex;justify-content:center;margin:2px 0 14px">${typeof LOGO === 'function' ? LOGO(54) : ''}</div><p class="faint" style="text-align:center;margin:0 0 12px">Opens in its own window, works offline, and sits with your other apps so you can pin it.</p>${INSTALL ? `<button class="gbtn pro" data-a="hinstall" style="width:100%;justify-content:center;margin:0 0 12px">Install Owestar</button>` : `<ol style="margin:0;padding-left:20px;display:grid;gap:8px">${steps.map(x => `<li>${x}</li>`).join('')}</ol>`}</div></div></div>` };
  render();
}
// "Update": desktop app gets the new installer, an installed web app reloads to the newest version, a browser tab installs it.
async function updateApp() {
  if (DESK) { openDownload(); return; }
  if (standalone) {
    say('Updating Owestar…', undefined, { icon: 'system_update', noUndo: true });
    try { if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.update(); } catch (e) { /* offline */ }
    try { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch (e) { /* none */ }
    save(); setTimeout(() => location.reload(), 400); return;
  }
  installApp();
}
const desktopOS = !isIOS && !/android/i.test(navigator.userAgent);
function installSettings() {
  if (DESK) return PLATFORM === 'linux' ? `<div class="sec">Dock</div><div class="card setgroup"><div class="setrow"><div class="si" style="--c:#5E43C8">${ms('push_pin')}</div><div class="grow"><div class="st">Pin Owestar to your dock</div><div class="sd">Adds Owestar to your dock and app menu so it opens in one click, even when it isn’t running.</div></div><button class="gbtn sm pro" data-a="hpin">Pin to dock</button></div></div>` : '';
  if (standalone) return desktopOS ? `<div class="sec">Install</div><div class="card setgroup"><div class="setrow"><div class="si" style="--c:#5E43C8">${ms('install_desktop')}</div><div class="grow"><div class="st">Get the desktop app</div><div class="sd">A regular installer for this computer (AppImage on Linux, .exe on Windows, .dmg on Mac).</div></div><button class="gbtn sm" data-a="hdesk">Download</button></div></div>` : '';
  return `<div class="sec">Install</div><div class="card setgroup"><div class="setrow"><div class="si" style="--c:#5E43C8">${ms('install_desktop')}</div><div class="grow"><div class="st">Install Owestar on this device</div><div class="sd">Opens in its own window, works offline, and sits with your other apps so you can pin it to your dock, taskbar or home screen.</div></div><button class="gbtn sm pro" data-a="hinstall">Install</button></div>${desktopOS ? `<div class="setrow"><div class="si" style="--c:#2F7BFF">${ms('download')}</div><div class="grow"><div class="st">Get the desktop app</div><div class="sd">A regular installer for this computer (AppImage on Linux, .exe on Windows, .dmg on Mac). Downloads here, no new tab.</div></div><button class="gbtn sm" data-a="hdesk">Download</button></div>` : ''}</div>`;
}
if (/^#install/.test(location.hash) && !standalone) setTimeout(() => { if (!INSTALL) installApp(); }, 1800);

// ---------- Settings: "Fix a problem" ----------
function troubleSettings() {
  const times = JSON.parse(localStorage.getItem(BAK + 'times') || '{}');
  const baks = ['0', '1', '2'].filter(i => localStorage.getItem(BAK + i) != null && times[i]);
  const st = !NET.online ? 'Offline' : NET.server === 'ok' ? 'Connected' : NET.server === 'unknown' ? (serverBase() ? 'Checking…' : 'No server set up') : NET.server === 'down' ? 'Can’t reach the server' : NET.server === 'outage' ? 'Service outage' : 'Running slowly';
  const row = (icon, color, t, d, ctl) => `<div class="setrow"><div class="si" style="--c:${color}">${ms(icon)}</div><div class="grow"><div class="st">${t}</div>${d ? `<div class="sd">${d}</div>` : ''}</div>${ctl}</div>`;
  return `<div class="sec">Fix a problem</div><div class="card setgroup">
    ${row('network_check', NET.online && NET.server === 'ok' ? '#1FAF6A' : '#E8772E', 'Connection', `${st}${NET.meta ? ' · server time checked ' + timeAgo(NET.checked) : ''}`, `<button class="gbtn sm" data-a="hretry">Check now</button>`)}
    ${row('system_update', '#2F7BFF', 'App version', `You have ${esc(APP_VERSION)}${NET.meta ? (updateState() ? ` · ${esc(NET.meta.latest)} is available` : ' · up to date') : ''}`, updateState() ? `<button class="gbtn sm pro" data-a="hupdate">Update</button>` : `<button class="gbtn sm" data-a="hcheckupd">Check</button>`)}
    ${row('healing', '#5E5CE6', 'Check and repair data', 'Finds and fixes damaged groups or expenses. Nothing you entered is lost.', `<button class="gbtn sm" data-a="hrepair">Repair</button>`)}
    ${row('cleaning_services', '#1AA6C9', 'Clear app cache', 'Fixes screens that look broken or won’t load. Your groups and expenses are kept.', `<button class="gbtn sm" data-a="hcache">Clear</button>`)}
    ${row('history', '#C08A00', 'Automatic backups', baks.length ? `Saved ${baks.map(i => timeAgo(times[i])).join(', ')}.` : 'One is saved every hour while you use Owestar.', baks.length ? `<button class="gbtn sm" data-a="hbackups">Restore</button>` : '')}
  </div>`;
}
const timeAgo = ts => { if (!ts) return 'never'; const s = (Date.now() - ts) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' d ago'; };

function restoreState(d, label) {
  S = d; S.settings = Object.assign(demo().settings, S.settings || {}); S.friends = S.friends || []; S.me = S.me || { name: 'You', pay: {} }; S.me.pay = S.me.pay || {}; S.chats = S.chats || [];
  repairState(S); syncFriends(); save(); go({ v: 'home' }); say(label); connectAll();
}
function healthClick(a, t) {
  if (a === 'hinstall') { modal = null; installApp(); return true; }
  if (a === 'hpin') { (async () => { try { const r = DESK && DESK.pinDock ? await DESK.pinDock() : { ok: false }; say(r.ok ? (r.already ? 'Owestar is already in your dock' : 'Pinned to your dock') : 'Couldn’t pin it automatically. Right-click Owestar in your dock and choose Add to Favorites.'); } catch (e) { say('Couldn’t pin it automatically. Right-click Owestar in your dock and choose Add to Favorites.'); } })(); return true; }
  if (a === 'hdesk') { location.href = OWESTAR_SITE + '/download.html?auto=1'; return true; }
  if (a === 'hdismiss') { NET.dismissed[t.dataset.k] = 1; render(); return true; }
  if (a === 'hupdate') { updateApp(); return true; }
  if (a === 'hstatus') { const u = NET.meta && NET.meta.statusPage; if (u) { if (DESK && DESK.openExternal) DESK.openExternal(u); else window.open(u, '_blank', 'noopener'); } return true; }
  if (a === 'hretry') { NET.online = navigator.onLine !== false; NET.fails = 0; NET.dismissed = {}; say(NET.online ? 'Checking the connection…' : 'Still offline. We’ll retry when you reconnect.'); retryEverything(); checkMeta(true).then(render); return true; }
  if (a === 'hcheckupd') { checkMeta(true).then(() => { say(!serverBase() ? 'Set up a server in Messages to get update checks.' : !NET.meta ? 'Couldn’t check right now. Try again later.' : updateState() ? `Owestar ${NET.meta.latest} is available.` : 'You have the latest version.'); }); return true; }
  if (a === 'hrepair') { const n = repairState(S); syncFriends(); save(); say(n ? `Fixed ${n} problem${n === 1 ? '' : 's'} in your data.` : 'Everything looks healthy. Nothing needed fixing.'); return true; }
  if (a === 'hcache') {
    sheet = { title: 'Clear the app cache? Your groups, expenses and settings are kept.', opts: [{ icon: 'cleaning_services', label: 'Clear cache and restart', fn: async () => {
      save();
      try { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch (e) { /* none */ }
      try { if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch (e) { /* none */ }
      IDB.db && IDB.db.close(); IDB.db = null; IDB.broken = false;
      if (DESK && DESK.clearCache) await DESK.clearCache(); else location.reload();
    } }] }; render(); return true;
  }
  if (a === 'hbackups') {
    const times = JSON.parse(localStorage.getItem(BAK + 'times') || '{}');
    sheet = { title: 'Restore an automatic backup? Changes made after it will be replaced.', opts: ['0', '1', '2'].filter(i => localStorage.getItem(BAK + i) != null && times[i]).map(i => ({ icon: 'history', label: `Backup from ${new Date(times[i]).toLocaleString()}`, fn: () => { try { save(); const d = JSON.parse(localStorage.getItem(BAK + i)); if (!d.groups) throw 0; setTimeout(() => restoreState(d, 'Backup restored')); } catch (e) { setTimeout(() => say('That backup is damaged too. Try another one.')); } } })) };
    render(); return true;
  }
  if (a === 'hrecover-file') { document.getElementById('s-restore')?.click(); return true; }
  if (a === 'hrecover-dl') { download('owestar-damaged-data.txt', localStorage.getItem(CORRUPT) || '', 'text/plain'); return true; }
  return false;
}

// What to tell people at start-up if their saved data needed help.
function bootNotices() {
  if (BOOT.lostAll) {
    modal = { kind: 'html', html: () => `<div class="modal"><div class="mpanel" style="max-width:460px"><div class="mbd" style="text-align:center;padding:28px 24px">
      <div class="permicon" style="width:64px;height:64px;border-radius:20px">${ms('healing', 32)}</div>
      <h2 style="font-size:20px">We couldn't read your saved data</h2>
      <div class="muted" style="margin:8px 0 18px">Something damaged it, and there was no automatic backup yet. If you have a backup file, restore it now. A copy of the damaged data is kept so support can try to rescue it.</div>
      <div style="display:flex;flex-direction:column;gap:8px"><label class="gbtn pro" style="cursor:pointer;justify-content:center">${ms('upload')} Restore a backup file<input type="file" id="s-restore" accept="application/json,.json" hidden></label>
      ${S.sync && S.sync.secret ? '' : `<button class="gbtn" data-a="linkcode">${ms('devices')} Get my data from another device</button>`}
      <button class="gbtn" data-a="hrecover-dl">${ms('download')} Save the damaged data</button><button class="gbtn" data-a="closemodal">Start fresh</button></div></div></div></div>` };
    render();
  } else if (BOOT.recovered) say(`Your last save was damaged, so we restored the automatic backup${BOOT.recovered.at ? ' from ' + timeAgo(BOOT.recovered.at) : ''}.`);
  else if (BOOT.repaired) say(`We found and fixed ${BOOT.repaired} problem${BOOT.repaired === 1 ? '' : 's'} in your saved data.`);
}
