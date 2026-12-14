// Service worker : l'appli fonctionne hors connexion une fois installée.
// Pense à changer VERSION à chaque mise en ligne d'une nouvelle version.
const VERSION = 'kinesidart-v7';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/util.js', 'js/config.js', 'js/store.js', 'js/sync.js', 'js/checkout.js', 'js/modes.js', 'js/engine.js', 'js/bot.js', 'js/stats.js', 'js/ui.js', 'js/install.js',
  'js/screens/home.js', 'js/screens/players.js', 'js/screens/setup.js', 'js/screens/game.js',
  'js/screens/result.js', 'js/screens/history.js', 'js/screens/tournaments.js', 'js/screens/sync.js', 'js/app.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Réseau d'abord (pour avoir la dernière version), cache si hors ligne
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request))
  );
});
