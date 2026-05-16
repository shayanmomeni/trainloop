// Trainloop Service Worker — v2 (post-refactor).
// Strategy: network-first for index.html (so updates land), cache-first for assets.
// Bump VERSION whenever shipping a file move/rename so old caches are evicted.

const VERSION = 'trainloop-v27';
const PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon.svg',
  './src/styles.css',
  './src/data/programs.js',
  './src/lib/utils.js',
  './src/lib/storage.js',
  './src/lib/logic.js',
  './src/lib/blocks.js',
  './src/components/Icon.js',
  './src/components/Primitives.js',
  './src/components/Charts.js',
  './src/components/EditDeleteSheet.js',
  './src/components/ReplaceExerciseModal.js',
  './src/components/WorkingSet.js',
  './src/components/ExerciseCard.js',
  './src/components/RestDayScreen.js',
  './src/components/EndSessionModal.js',
  './src/components/EffortInfoModal.js',
  './src/components/SessionBottomBar.js',
  './src/components/DayPicker.js',
  './src/components/PasswordGate.js',
  './src/components/TrainTab.js',
  './src/components/StatsTab.js',
  './src/components/ExportTab.js',
  './src/components/ProfileTab.js',
  './src/components/MeasurementsTab.js',
  './src/components/HomeRoutineTab.js',
  './src/components/App.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const isSameOrigin = url.origin === self.location.origin;
  if (!isSameOrigin) return;

  const isHTML = req.mode === 'navigate' ||
                 req.destination === 'document' ||
                 url.pathname.endsWith('/') ||
                 url.pathname.endsWith('/index.html');

  if (isHTML) {
    // Network-first for HTML so deploys land immediately
    event.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((cache) => cache.put(req, copy));
        return res;
      }).catch(() => caches.match(req).then((c) => c || caches.match('./index.html')))
    );
    return;
  }

  // Cache-first for icons / static
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(VERSION).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => cached);
    })
  );
});
