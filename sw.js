// Offline support: the app shell, content, Qur'an text and font are cached on install.
// Recitation audio is not touched here: the app saves it in its own cache when you download it.
const VERSION = 'labbaik-v2-1';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/ui.js', 'js/state.js', 'js/router.js', 'js/prayer.js', 'js/beads.js', 'js/audio.js', 'js/quran-data.js',
  'js/views/common.js', 'js/views/today.js', 'js/views/counter.js', 'js/views/dhikr.js', 'js/views/quran.js', 'js/views/umrah.js', 'js/views/settings.js',
  'data/content.json', 'data/quran.json', 'fonts/Hafs_20.ttf',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('labbaik-v') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;   // audio streams straight from EveryAyah
  // Network first (so updates show at once), the cache when offline or the network is slow.
  e.respondWith(caches.open(VERSION).then(async cache => {
    const net = fetch(e.request).then(res => {
      if (res.ok && res.type === 'basic') cache.put(e.request, res.clone());
      return res;
    });
    const slow = new Promise(r => setTimeout(r, 3500));
    try {
      const res = await Promise.race([net, slow]);
      if (res) return res;
    } catch { /* offline */ }
    const cached = await cache.match(e.request, { ignoreSearch: true })
      || (e.request.mode === 'navigate' ? await cache.match('index.html') : null);
    if (cached) return cached;
    return net.catch(() => Response.error());
  }));
});
