// Keeps Recall working offline. Shows the saved copy at once, then quietly refreshes it.
const CACHE = 'recall-v3';
const SHELL = [
  './', 'index.html', 'css/app.css', 'manifest.webmanifest',
  'js/app.js', 'js/content.js', 'js/engine.js', 'js/store.js', 'js/sound.js', 'js/highlight.js',
  'icons/icon-192.png', 'icons/apple-touch-icon.png', 'content/index.json',
  'sounds/tap.mp3', 'sounds/select.mp3', 'sounds/correct.mp3', 'sounds/wrong.mp3', 'sounds/hint.mp3',
  'sounds/complete.mp3', 'sounds/levelup.mp3',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(e.request);
    const fresh = fetch(e.request).then(res => {
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    }).catch(() => cached);
    return cached || fresh;
  }));
});
