/**
 * Service Worker: Offline Cache Engine
 * UUIDv7: 019b5bfb-7d80-7000-8000-000000000006
 * SemVer: 10.0.0
 * Timestamp: 2026-12-26T12:10:00Z
 */

const CACHE_NAME = 'tockwright-v10.0.0';
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/src/core/contracts.js',
  '/src/core/scheduler.js',
  '/src/core/polyrhythm.js',
  '/src/core/additive-meter.js',
  '/src/core/tempo-ramp.js',
  '/src/core/tap-tempo.js',
  '/src/core/resync.js',
  '/src/audio/woodblock-processor.js',
  '/src/audio/master-bus.js',
  '/src/audio/fallback-pool.js',
  '/src/observability/telemetry.js',
  '/src/workers/timer-worker.js',
  '/src/qa/acoustic-verifier.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((k) => {
          if (k !== CACHE_NAME) return caches.delete(k);
        })
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
