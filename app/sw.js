// L'app s'ouvre aussi sans réseau. Réseau d'abord, copie du téléphone sinon. La mise à jour du fauteuil, elle, vient toujours du réseau.
const C = 'jtuning-app-1', L = ['./', 'index.html', 'style.css', 'app.js', 'modes.js', 'fauteuil.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(L))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('jtuning-app-') && n != C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), n = u.pathname.slice(new URL('./', location).pathname.length) || './';
  if (e.request.method != 'GET' || u.origin != location.origin || !L.includes(n)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); } return r; }).catch(() => caches.match(e.request, {ignoreSearch: true})));
});
