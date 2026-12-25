const CACHE_NAME = 'rmm-shell-v11-v2-2-integrated-rules';
const APP_SHELL = ['./', './index.html', './styles.css', './rmm-rules.js', './rmm-content.js', './app.js', './supabase-config.js', './manifest.webmanifest', './icon.svg', './assets/ordem-paranormal-ficha-1.webp', './assets/ordem-paranormal-ficha-2.webp', './assets/paranormal-investigation.webp'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(request).then(response => {
    const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(request, copy)); return response;
  }).catch(() => caches.match(request).then(cached => cached || caches.match('./index.html'))));
});
