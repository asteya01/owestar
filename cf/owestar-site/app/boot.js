/* Start-up: connect chats, draw the app, then offer notifications. */
connectAll();
render();
extrasBoot();
bootNotices();
checkMeta(true);
if (S.sync && S.sync.key) setTimeout(() => syncNow(true), 800);
setTimeout(maybeAskNotifications, 2500);
window.addEventListener('focus', () => { if (route.v === 'chat' && route.c) { const c = chatById(route.c); if (c && c.unread) render(); } });
if (DESK && DESK.onOpenLink) DESK.onOpenLink(url => { if (/join/.test(url)) joinInvite(url); });
if (DESK && DESK.setBackground) DESK.setBackground(S.settings.bg !== false);

// Web version: install a service worker so Owestar opens offline and can be added to a phone's home screen.
if (!DESK && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    const look = () => reg.update().catch(() => {});
    look(); document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); }); setInterval(look, 36e5);
  }).catch(() => {});
  // a newer version took over: load it as soon as nothing is being typed
  let reloaded = false;
  const fresh = () => { if (reloaded) return; const busy = document.querySelector('#modal:not(:empty), .sheet.open, input:focus, textarea:focus'); if (busy) return setTimeout(fresh, 4000); reloaded = true; location.reload(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) fresh(); });
}

try { if (!DESK && (matchMedia('(display-mode: standalone)').matches || navigator.standalone)) localStorage.setItem('owestar.installed', '1'); } catch (e) {}

// Dock / app-grid shortcuts: Quick add, Scan a receipt, Settle up (also from the manifest's right-click menu)
function runShortcut() {
  const h = (location.hash || '').replace('#', ''); if (!/^(quickadd|scan|settle)$/.test(h)) return;
  history.replaceState(null, '', location.pathname + location.search);
  if (route.v === 'welcome') return;
  if (h === 'settle') return go({ v: 'owe' });
  const x = document.createElement('button'); x.dataset.a = h; x.style.display = 'none'; (app || document.body).appendChild(x); x.click(); x.remove();
}
setTimeout(runShortcut, 700); addEventListener('hashchange', runShortcut);
