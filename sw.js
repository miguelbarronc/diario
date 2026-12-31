// Guarda la app (vacía, sin datos) para que abra sin internet. Al publicar cambios, sube VERSION aquí y en js/app.js.
const VERSION = '1.3.0', CACHE = `diario-${VERSION}`;
const ARCHIVOS = ['./', './index.html', './manifest.webmanifest', './css/app.css', './js/app.js', './js/puerta.js', './js/texto.js', './fonts/outfit-600.woff2', './img/ala-dia.svg', './img/ala-noche.svg', './img/ala-marca.svg', './icons/alas-180.png', './icons/alas-192.png', './icons/alas-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((c) => c.startsWith('diario-') && c !== CACHE).map((c) => caches.delete(c)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;      // lo que va y viene de tu cuenta nunca se guarda aquí
  e.respondWith(caches.open(CACHE).then((c) => c.match(r, { ignoreSearch: true })).then((g) => g || fetch(r)));
});
