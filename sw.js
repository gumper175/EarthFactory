// Offline copy. Each build has its own cache; a new version is only switched on after the player agrees.
const VERSION = '8bc28d86aa79', PRE = 'ef-' + self.registration.scope + '-', CACHE = PRE + VERSION, FILES = ["./","apple-touch-icon.png","atlas.png","font.woff2","game.js","icon-192.png","icon-512.png","index.html","logo.png","manifest.webmanifest","style.css"];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(async () => { if ((await caches.keys()).includes('earth-' + self.registration.scope + '-1')) await self.skipWaiting(); })));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => (k.startsWith(PRE) && k !== CACHE) || k === 'earth-' + self.registration.scope + '-1').map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'activate') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => { const c = await caches.open(CACHE), hit = await c.match(r, { ignoreSearch: true }) || (r.mode === 'navigate' && await c.match('index.html')); return hit || fetch(r); })());
});
