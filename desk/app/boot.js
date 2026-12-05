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
if (!DESK && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
