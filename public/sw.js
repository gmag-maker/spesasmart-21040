// SpesaSmart 21040 — service worker
// L'app (pagina, codice, stili, caratteri) viene salvata tutta all'installazione, così si apre anche
// senza connessione. I prezzi e i negozi li salva l'app stessa sul telefono.
const RISORSE = []; // riempito dalla build (vite.config.ts) con i file da salvare
const VERSIONE = 'dev';
const CACHE = 'spesasmart-' + VERSIONE;
const ATTESA_RETE = 3000; // con poco segnale non si resta a guardare la pagina bianca

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(['./', ...RISORSE].map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      // solo le copie di SpesaSmart: sullo stesso indirizzo possono esserci altre app
      .then((chiavi) => Promise.all(chiavi.filter((k) => k.startsWith('spesasmart-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function pagina(req) {
  const salvata = () => caches.match('./', { cacheName: CACHE });
  const rete = fetch(req);
  const attesa = new Promise((ok) => setTimeout(ok, ATTESA_RETE));
  try {
    const risposta = await Promise.race([rete, attesa]);
    if (risposta && risposta.ok) return risposta;
    return (await salvata()) || risposta || rete;
  } catch (e) {
    return (await salvata()) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(pagina(req));
  } else if (url.pathname.includes('/assets/')) {
    // il nome contiene l'impronta del contenuto: la copia salvata è sempre giusta
    event.respondWith(caches.match(req).then((r) => r || fetch(req)));
  } else {
    event.respondWith(fetch(req).catch(() => caches.match(req).then((r) => r || Response.error())));
  }
});
