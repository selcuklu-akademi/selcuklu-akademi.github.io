const CACHE_NAME = 'selcuklu-akademi-portal-v4';
const PORTAL_ASSETS = [
  './',
  './index.html',
  './style.css?v=2',
  './app.js',
  './logo.png',
  './logo-outline.png',
  './manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PORTAL_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => (k.startsWith('selcuklu-akademi-portal-') || k === 'selcuklu-akademi-v1' || k === 'selcuklu-akademi-v2') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Alt uygulamalara (/aol/, /aof/ vb.) kesinlikle müdahale etme
  const p = url.pathname;
  const isPortalPath = p === '/' || p === '/index.html' || p === '/style.css' || p === '/app.js' || p === '/logo.png' || p === '/logo-outline.png' || p === '/manifest.json';
  if (!isPortalPath) return;

  // HTML için ağ öncelikli (güncellemeleri anında alır, çevrimdışıysa önbellekten açar)
  if (req.mode === 'navigate' || p === '/' || p === '/index.html') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || caches.match('./index.html')))
    );
    return;
  }

  // Statik portal varlıkları için önbellek öncelikli + arka planda güncelleme
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || networkFetch;
    })
  );
});
