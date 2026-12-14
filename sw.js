// Offline support: cache the whole app on first visit, then serve from cache
// and refresh it in the background. Bump VERSION when shipping changes.
const VERSION = 'parlour-v1';
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'assets/icon.svg', 'assets/icon-192.png', 'assets/icon-512.png',
  'assets/fonts/bricolage.woff2', 'assets/fonts/dmmono.woff2',
  'src/app.js', 'src/style/inkpress.css', 'src/style/app.css',
  'src/core/audio.js', 'src/core/store.js', 'src/core/ui.js', 'src/core/icons.js',
  'src/games/solitaire/solitaire.js', 'src/games/solitaire/cards.js', 'src/games/solitaire/solitaire.css',
  'src/games/minesweeper/minesweeper.js', 'src/games/minesweeper/minesweeper.css',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(res => {
      if (res.ok) caches.open(VERSION).then(c => c.put(e.request, res.clone()));
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
