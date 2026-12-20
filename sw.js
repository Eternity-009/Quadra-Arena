/**
 * QUADRA ARENA v3.0.0 — Production Offline-First Service Worker
 * Precaches all app shell & game modules (including i18n.js & vocabData.js),
 * uses stale-while-revalidate for smooth updates, and auto-cleans old caches.
 */

const CACHE_NAME = 'quadra-arena-v3.0.0-r15';
const CACHE_PREFIX = 'quadra-arena-';
const NAV_TIMEOUT_MS = 3500;
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './js/icons.js',
  './js/config.js',
  './js/i18n.js',
  './js/vocabData.js',
  './js/themes.js',
  './js/mascots.js',
  './js/storage.js',
  './js/sound.js',
  './js/fx.js',
  './js/commentary.js',
  './js/achievements.js',
  './js/profile.js',
  './js/timer.js',
  './js/ai.js',
  './js/online.js',
  './js/app.js',
  './js/games/beastTac.js',
  './js/games/ultimateTac.js',
  './js/games/dotDash.js',
  './js/games/mathBlitz.js',
  './js/games/lexiDuel.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first with timeout fallback for remote pack updates (packs.json) & HTML navigation
  if (request.mode === 'navigate' || url.pathname.endsWith('packs.json')) {
    const fetchWithTimeout = () =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('NAV_TIMEOUT')), NAV_TIMEOUT_MS);
        fetch(request)
          .then((res) => {
            clearTimeout(timer);
            if (res && res.status === 200) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            resolve(res);
          })
          .catch((err) => {
            clearTimeout(timer);
            reject(err);
          });
      });

    event.respondWith(
      fetchWithTimeout().catch(() =>
        caches.match(request).then((cached) => cached || caches.match('./index.html'))
      )
    );
    return;
  }

  // Cache-first with background refresh for static assets
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
