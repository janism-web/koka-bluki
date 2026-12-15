/* Spēļu kaste — service worker
 * Versiju maina TIKAI šeit (VERSION). Manifestā un HTML nekādu ?v= nav.
 * Stratēģija:
 *  - install: precache visus resursus; netiek aktivizēts pats (gaida lietotāja "Atjaunināt")
 *  - fetch (same-origin GET): cache-first no versijas keša, atslēga = bez query string
 *  - navigācija bez tīkla: krīt atpakaļ uz kešoto lapu vai index.html
 */
const VERSION = '7.15.0';
const CACHE_NAME = 'spelu-kaste-v9-perf' + VERSION;

const ASSETS = [
  './',
  './index.html',
  './spele15.html',
  './koka-bloki.html',
  './manifest.json',
  './shared.css',
  './shared.js',
  './hub.css',
  './hub.js',
  './spele15.css',
  './spele15.js',
  './koka-bloki.css',
  './koka-bloki.js',
  './sastregums.html',
  './sastregums.css',
  './sastregums.js',
  './bumbas-cels.html',
  './bumbas-cels.css',
  './bumbas-cels.js',
  './dambrete.html',
  './dambrete.css',
  './dambrete.js',
  './fonts/nunito-latin-wght-normal.woff2',
  './fonts/nunito-latin-ext-wght-normal.woff2',
  './icon.svg',
  './icon-maskable.svg',
  './icon-monochrome.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './icon-mono-192.png',
  './icon-mono-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      // cache: 'reload' — lai precache nekad nepaņem vecu versiju no HTTP keša
      Promise.all(ASSETS.map((u) => cache.add(new Request(u, { cache: 'reload' }))))
    )
  );
  // skipWaiting NAV: lapa pati pasaka, kad lietotājs nospiež "Atjaunināt"
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('spelu-kaste-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function cacheKey(url) {
  // ./koka-bloki.html?action=new  ->  ./koka-bloki.html
  return new Request(url.origin + url.pathname);
}

// Cache-first: visi faili nāk no VIENAS versijas keša, tāpēc HTML un JS nekad nesajaucas.
// Jaunu versiju piegādā tikai jauns sw.js (VERSION) — un lietotājs to apstiprina ar "Atjaunināt".
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const key = cacheKey(url);
    const cached = await cache.match(key);
    if (cached) return cached;
    try {
      const resp = await fetch(req);
      if (resp && resp.status === 200 && resp.type === 'basic') cache.put(key, resp.clone());
      return resp;
    } catch (e) {
      if (req.mode === 'navigate') return (await cache.match('./index.html')) || Response.error();
      return Response.error();
    }
  })());
});
