/* PWA service worker for the Mucusless Healing web build (expo export --platform web).
   Strategy: cache-first for same-origin static assets; network for everything else.
   API calls are never cached (auth + fresh rhythm data). */

const CACHE_NAME = 'mucusless-static-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // Static assets (fonts, images, JS bundles) -> cache-first with background fill.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(event.request);
      if (cached) return cached;
      try {
        const response = await fetch(event.request);
        if (response.ok && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/_expo/') || url.pathname === '/manifest.json')) {
          cache.put(event.request, response.clone());
        }
        return response;
      } catch {
        return cached || Response.error();
      }
    })()
  );
});
