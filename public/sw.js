/* OUR TABLE service worker: offline app shell, cached recipe photos, web push. */
const VERSION = 'ot-v2';
const SHELL = ['/', '/recipes', '/plan', '/shopping', '/profile', '/recipe', '/cook', '/pantry', '/login', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.allSettled(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' }))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Never cache API/auth/realtime traffic — data offline comes from the app's own local cache.
  if (url.pathname.startsWith('/api/') || url.hostname.endsWith('supabase.co') && !url.pathname.includes('/storage/v1/object/public/')) return;

  // Pages: network first, fall back to the cached page (ignoring ?r=…), then to the home shell.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((res) => {
      const copy = res.clone(); caches.open(VERSION).then((c) => c.put(url.pathname, copy)); return res;
    }).catch(async () => (await caches.match(url.pathname)) || (await caches.match('/')) || Response.error()));
    return;
  }
  // Static assets & recipe photos: cache first.
  if (url.hostname === 'images.unsplash.com' || url.hostname === 'i.ytimg.com' || url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || url.pathname.includes('/storage/v1/object/public/') || /\.(woff2?|png|jpg|jpeg|webp|svg|css|js)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    })));
  }
});

self.addEventListener('push', (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch { data = { title: 'OUR TABLE', body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(data.title || 'OUR TABLE', {
    body: data.body || '', icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url: data.url || '/' }, tag: data.tag || ('ot-' + (data.url || 'home')), renotify: true,
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) { c.navigate(url); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
