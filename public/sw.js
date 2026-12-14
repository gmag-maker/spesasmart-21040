// SpesaSmart 21040 — service worker
// Rete prima di tutto: con connessione si carica sempre l'ultima versione dell'app;
// la copia salvata serve solo quando si è offline.
const CACHE = 'spesasmart-v7';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(['./', './index.html'])));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((chiavi) => Promise.all(chiavi.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then((risposta) => {
        if (risposta.ok && (req.mode === 'navigate' || req.url.includes('/assets/'))) {
          const copia = risposta.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copia));
        }
        return risposta;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('./')))
  );
});
