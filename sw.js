// سرویس‌یار — Service Worker (آفلاین کامل + به‌روزرسانی خودکار)
const CACHE_NAME = 'servisyar-pwa-v8';
const FONT_CACHE = 'servisyar-fonts-v1';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME && key !== FONT_CACHE)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Cache-first for Google Fonts (Vazirmatn) so typography works offline after first load
  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then(cache =>
        cache.match(req).then(cached => {
          if (cached) return cached;
          return fetch(req).then(networkRes => {
            if (networkRes && (networkRes.ok || networkRes.type === 'opaque')) {
              cache.put(req, networkRes.clone());
            }
            return networkRes;
          }).catch(() => cached);
        })
      )
    );
    return;
  }

  // Same-origin requests: Network-first with instant Cache fallback
  // (Ensures GitHub Pages updates appear automatically when online, and app works 100% offline)
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then(networkRes => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          }
          return networkRes;
        })
        .catch(() =>
          caches.match(req, { ignoreSearch: true }).then(cached => {
            if (cached) return cached;
            if (req.mode === 'navigate') {
              return caches.match('./index.html');
            }
            return new Response('آفلاین', { status: 503, statusText: 'Offline' });
          })
        )
    );
  }
});
