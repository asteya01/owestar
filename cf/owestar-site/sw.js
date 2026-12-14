/* Owestar site worker: only here so browsers treat the site as installable. It caches nothing. The app has its own worker at /app/sw.js. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
