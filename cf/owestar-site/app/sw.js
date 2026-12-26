/* Owestar web app: works offline once opened. The app shell is cached on install; the receipt scanner's large
   files are cached the first time you scan. Everything you enter stays on the device either way. */
const VERSION = 'owestar-web-1798316559';
const SHELL = ["./", "account.js", "activity.js", "app.js", "app.webmanifest", "board.js", "boot.js", "calendar.js", "cats.js", "chat.js", "chatpreview.js", "chatx.js", "checkout.js", "claim.js", "config.js", "crystal.js", "demo.js", "desktop.js", "extras.js", "favicon.svg", "features.js", "flow.js", "fonts/barlowcondensed.woff2", "fonts/dmsans.woff2", "fonts/inter.woff2", "glass.js", "gpuscan.js", "growth.js", "health.js", "home.js", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "icons.js", "index.html", "island.js", "join.js", "juice.js", "lang.js", "locks.js", "logic.js", "logo.png", "look.js", "max.js", "mini.html", "motion.js", "notify.js", "perks.js", "perms.data.js", "perms.js", "pip.js", "pipchat.js", "pro.js", "qol.js", "quickadd.js", "quiet.css", "quiet.js", "report.js", "saver.js", "saverenv.js", "savers.js", "sbchat.js", "scanner.js", "speak.js", "storeprep.js", "styles.css", "supabase.js", "sync.js", "undo.js", "vendor/qrcode.js", "vendor/tesseract.min.js", "vendor/worker.min.js", "voice.js", "wordmark.js", "wow.js", "wow2.js"];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;           // chat and sync go straight to the network
  if (e.request.mode === 'navigate') {
    // pages: try the network first so updates arrive, fall back to the cached app when offline
    e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put('./', copy)); return r; }).catch(() => caches.match('./', { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
    return;
  }
  if (u.pathname.includes('/vendor/') || u.pathname.includes('/fonts/')) {   // big, never-changing files: cache first
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); } return r; })));
    return;
  }
  // the app's own files: newest from the network every time, cached copy only when offline
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
