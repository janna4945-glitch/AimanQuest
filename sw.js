const CACHE_NAME = 'aimanquest-cache-v1';
const RUNTIME_CACHE = 'aimanquest-runtime-v1';

// Daftar aset inti aplikasi AimanQuest yang di-cache saat instalasi
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './data/aimanquest-data.json'
];

// 1. Event Install: Simpan aset inti ke dalam cache
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(PRECACHE_ASSETS);
      })
      .then(() => self.skipWaiting())
  );
});

// 2. Event Activate: Bersihkan cache versi lama
self.addEventListener('activate', (event) => {
  const currentCaches = [CACHE_NAME, RUNTIME_CACHE];
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (!currentCaches.includes(cacheName)) {
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => self.clients.claim())
  );
});

// 3. Event Fetch: Strategi caching untuk mode offline & performa cepat
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Abaikan request non-GET dan ekstensi browser
  if (request.method !== 'GET' || !request.url.startsWith('http')) {
    return;
  }

  // Strategi Network-First untuk data JSON (agar soal/kurikulum selalu terbaru)
  if (request.url.endsWith('.json')) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          const responseClone = networkResponse.clone();
          caches.open(RUNTIME_CACHE).then((cache) => {
            cache.put(request, responseClone);
          });
          return networkResponse;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Strategi Cache-First untuk halaman, aset statis, font, dan ikon
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(request)
        .then((networkResponse) => {
          if (
            !networkResponse ||
            networkResponse.status !== 200 ||
            networkResponse.type !== 'basic' && networkResponse.type !== 'cors'
          ) {
            return networkResponse;
          }

          const responseToCache = networkResponse.clone();
          caches.open(RUNTIME_CACHE).then((cache) => {
            cache.put(request, responseToCache);
          });

          return networkResponse;
        })
        .catch(() => {
          // Fallback ke index.html jika pengguna offline membuka navigasi baru
          if (request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        });
    })
  );
});
