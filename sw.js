/* netcn tools service worker · 20261218a2 */
const CACHE = 'web-tools-calculators-20261218a2';
const CORE = [
  "/",
  "/en/",
  "/offline.html",
  "/manifest.webmanifest",
  "/favicon.ico",
  "/assets/tools.css?v=20261218a2",
  "/assets/tools.js?v=20261218a2",
  "/assets/units.js?v=20261218a2",
  "/assets/fx-core.js?v=20261218a2",
  "/assets/fx.js?v=20261218a2",
  "/assets/rates.js?v=20261218a2",
  "/assets/travel.js?v=20261218a2",
  "/assets/time-core.js?v=20261218a2",
  "/assets/time.js?v=20261218a2",
  "/assets/text-tools.js?v=20261218a2",
  "/assets/image-tools.js?v=20261218a2",
  "/assets/pdf-tools.js?v=20261218a2",
  "/assets/calc-tools.js?v=20261218a2",
  "/assets/detect-tools.js?v=20261218a2",
  "/assets/search.js?v=20261218a2",
  "/assets/icon-192.png",
  "/assets/icon-512.png",
  "/assets/icon.svg",
  "/shell/shell.js?v=20261218a2",
  "/shell/netcn-shell.css?v=20261218a2",
  "/shell/netcn-ui.css?v=20261218a2"
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          return response;
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match('/offline.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((hit) => hit || fetch(request).then((response) => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
      }
      return response;
    }))
  );
});
