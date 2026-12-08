/* Nos repas · service worker : réseau d'abord (les mises à jour arrivent tout de suite),
   copie locale en secours pour ouvrir l'appli sans connexion. Les données Supabase ne passent pas par ici. */
const CACHE = 'nos-repas-v2';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'css/pont.css', 'fonts/nunito-sans.woff2', 'fonts/unbounded.woff2',
  'vendor/supabase-2.119.2.js', 'js/config.js', 'js/base.js', 'js/dessins.js', 'js/etat.js', 'js/vues.js', 'js/feuilles.js', 'js/claude.js',
  'js/pont.js', 'js/actions.js', 'icons/icon-192.png', 'icons/logo-128.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
