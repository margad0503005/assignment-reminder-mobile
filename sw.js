const CACHE_NAME = 'assignment-reminder-pwa-v3-push-default-server-v2';
const ASSETS = [
  './', './index.html', './styles.css', './app.js', './push-addon.js', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './apple-touch-icon.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))),
    self.clients.claim()
  ]));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
      }
      return response;
    }))
  );
});

// Version 3.1: Web Push works even while the PWA window is closed.
self.addEventListener('push', event => {
  let data = {};
  try { if (event.data) data = event.data.json(); } catch (_) {}
  event.waitUntil(self.registration.showNotification(data.title || '作业截止提醒', {
    body: data.body || '请检查你的作业截止时间',
    icon: './icon-192.png',
    badge: './icon-192.png',
    tag: data.tag || 'assignment-reminder',
    data: {url: './'}
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const destination = new URL('./', self.registration.scope).href;
    const clients = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    for (const client of clients) {
      if (client.url.startsWith(self.registration.scope) && 'focus' in client) {
        await client.focus(); return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(destination);
  })());
});
