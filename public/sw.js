// Basic PWA service worker with safe update behavior.
// NOTE: This project is built with Vite, so we avoid hardcoding bundle paths.

const CACHE_NAME = 'servicebok-v2';
const PRECACHE_URLS = ['/manifest.json', '/favicon.png'];

self.addEventListener('message', (event) => {
  if (event?.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(PRECACHE_URLS);
      // Activate updated SW immediately
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames.map((name) => (name !== CACHE_NAME ? caches.delete(name) : Promise.resolve())));
      // Take control of open pages immediately
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Only handle GET requests
  if (req.method !== 'GET') return;

  // Network-first for navigations so UI updates are not stuck behind cache.
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          // Cache the latest app shell for offline fallback
          const cache = await caches.open(CACHE_NAME);
          cache.put('/', fresh.clone());
          return fresh;
        } catch {
          const cache = await caches.open(CACHE_NAME);
          const cached = await cache.match('/');
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  // Cache-first for same-origin static assets; fall back to network.
  event.respondWith(
    (async () => {
      const cached = await caches.match(req);
      if (cached) return cached;

      const res = await fetch(req);
      try {
        const url = new URL(req.url);
        if (res.ok && url.origin === self.location.origin) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(req, res.clone());
        }
      } catch {
        // ignore cache errors
      }
      return res;
    })()
  );
});
