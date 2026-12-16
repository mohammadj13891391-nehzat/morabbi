/* مورابی PWA service worker — cache-first روی shell + network-first روی API
   هدف: قابل‌نصب روی گوشی (Add to Home Screen) + دسترسی آفلاین به صفحات.
   توجه: اپ روی زیرمسیر /morabi/ نصب می‌شود؛ همهٔ مسیرها نسبت به خودِ SW
   (self.location) ساخته می‌شوند تا با ریشهٔ دامنه اشتباه نشوند. */
const CACHE = 'morabbi-v2';
const BASE = new URL('./', self.location).pathname; // "/morabi/" یا "/"
const SHELL = [BASE, `${BASE}index.html`];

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

  // درخواست‌های API (روی دامنهٔ api. و زیرمسیر /api/): هرگز کش نمی‌شوند،
  // وگرنه دادهٔ کاربران پس از logout یا تغییر، به‌صورت کهنه سرو می‌شود.
  if (url.pathname.includes('/api/')) {
    e.respondWith(fetch(req).catch(() => Response.error()));
    return;
  }

  // منابع cross-origin (فونت و ...): مستقیم از شبکه، بدون کش.
  if (url.origin !== self.location.origin) return;

  // Shell/assetهای خود اپ: cache-first + بروزرسی در پس‌زمینه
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
