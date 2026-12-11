/* Guarda la app para que abra sin conexión. Los datos viven en el dispositivo, no acá. */
const CACHE = 'finanzas-v12';
const ARCHIVOS = ['./', 'index.html', 'css/app.css?v=12', 'js/app.js?v=12', 'js/firebase-config.js?v=12', 'js/nube.js?v=12', 'manifest.webmanifest', 'img/icono.svg', 'img/icono-192.png', 'img/icono-512.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // la cotización va siempre a la red
  // Primero la red (para recibir arreglos), si no hay conexión, la copia guardada.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => {
    const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); return r;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});
