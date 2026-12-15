/* مورابی PWA service worker — cache-first روی shell + network-first روی API
   هدف: قابل‌نصب روی گوشی (Add to Home Screen) + دسترسی آفلاین به صفحات. */
const CACHE = 'morabbi-v1';
const SHELL = ['/', '/index.html'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // API را offline نمی‌کشیم؛ فقط network-first
  if (url.pathname.startsWith('/api/')) {
    e.respondWith(
      fetch(req).catch(() => caches.match(req).then((c) => c || Response.error()))
    );
    return;
  }

  // Shell/assetها: cache-first + بروزرسی در پس‌زمینه
  e.respondWith(
    caches.match(req).then((hit) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || network;
    })
  );
});
