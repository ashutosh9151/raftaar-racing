/* RAFTAAR: Jahan Rukna Mana Hai - Service Worker (offline PWA support) */
const CACHE_NAME = 'raftaar-racing-v10';

// Resolve paths relative to the SW scope (works on GitHub Pages sub-paths like /raftaar-racing/)
function scopeUrl(path) {
  return new URL(path, self.registration.scope).href;
}

// Pre-cache the complete game shell on first visit
self.addEventListener('install', (event) => {
  const appShell = [
    './',
    './index.html',
    './manifest.json',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-maskable-512.png',
    './icons/apple-touch-icon.png',
    './icons/favicon.png',
    './vendor/three.min.js',
    './vendor/GLTFLoader.js',
    './vendor/DRACOLoader.js',
    './vendor/draco/draco_wasm_wrapper.js',
    './vendor/draco/draco_decoder.wasm',
    './vendor/draco/draco_decoder.js',
    './js/glb-car.js',
    './js/cars3d.js',
    './js/vehicle-renderer.js',
    './js/textures.js',
    './js/car-loft.js',
    './js/track3d.js',
    './js/ai3d.js',
    './js/fx3d.js',
    './js/voice.js',
    './js/engine3d.js',
    './assets/models/ferrari.glb',
    './assets/fonts/fonts.css',
    './assets/fonts/rajdhani-600.woff2',
    './assets/fonts/rajdhani-700.woff2',
    './assets/fonts/russo-one.woff2',
    './assets/img/logo-wordmark.svg'
  ].map(scopeUrl);

  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(appShell))
      .then(() => self.skipWaiting())
  );
});

// Remove old caches when a new version is deployed
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  const indexUrl = scopeUrl('./index.html');
  const rootUrl = scopeUrl('./');

  // HTML / navigation: network-first (so updates arrive), cached copy offline
  if (request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && !response.redirected) {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(indexUrl, copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches
            .match(indexUrl)
            .then((cached) => cached || caches.match(rootUrl))
            .then((cached) => cached || Response.error())
        )
    );
    return;
  }

  // Icons / manifest / screenshots: cache-first, then network
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, copy))
            .catch(() => {});
        }
        return response;
      });
    })
  );
});
