/* مورابی PWA service worker
   هدف: قابل‌نصب روی گوشی (Add to Home Screen) + دسترسی آفلاین به صفحات.

   استراتژی:
   • API هرگز کش نمی‌شود (وگرنه دادهٔ کاربران بعد از logout یا تغییر، کهنه سرو می‌شود).
   • ناوبری/HTML: network-first → بلافاصله پس از دیپلوی، باندل جدید دیده می‌شود
     و در آفلاین از کشِ shell برمی‌گردد.
   • فایل‌های هش‌دار (main-XXXX.js / chunk-XXXX.js / styles-XXXX.css): cache-first
     (نام آن‌ها با هر تغییر محتوا عوض می‌شود، پس کشیدنشان امن است).
   • بقیهٔ منابع هم‌مبدأ: network-first + fallback به کش.

   توجه: اپ روی زیرمسیر /morabi/ نصب می‌شود؛ همهٔ مسیرها نسبت به خودِ SW
   (self.location) ساخته می‌شوند تا با ریشهٔ دامنه اشتباه نشوند. */
const CACHE = 'morabbi-v4';
const BASE = new URL('./', self.location).pathname; // "/morabi/" یا "/"
const SHELL = [BASE, `${BASE}index.html`];
const HASHED = /(?:main|chunk|styles|polyfills)-[A-Z0-9]{6,}\.(?:js|css)$/;

const putInCache = (req, res) => {
  if (res && res.status === 200) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
  }
  return res;
};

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

  // ۱) درخواست‌های API (دامنهٔ api. و هر زیرمسیر /api/): فقط شبکه
  if (url.pathname.includes('/api/')) {
    e.respondWith(fetch(req).catch(() => Response.error()));
    return;
  }

  // ۲) منابع cross-origin (فونت و ...): مستقیم از شبکه، بدون کش
  if (url.origin !== self.location.origin) return;

  // ۳) خودِ SW و manifest: هرگز دخالت نکنیم (وگرنه به‌روزرسانی SW قفل می‌شود)
  if (/\/sw\.js$/.test(url.pathname) || /manifest\.webmanifest$/.test(url.pathname)) return;

  const isShell = req.mode === 'navigate' || req.destination === 'document' ||
    url.pathname === `${BASE}index.html`;

  // ۴) HTML/ناوبری: network-first با برگشت به کش (کلید ثابت BASE)
  if (isShell) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(BASE, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(BASE).then((hit) => hit || Response.error()))
    );
    return;
  }

  // ۵) assetهای هش‌دار: cache-first
  if (HASHED.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => putInCache(req, res))
        .catch(() => Response.error()))
    );
    return;
  }

  // ۶) بقیهٔ فایل‌ها (تصویر/آیکون/... بدون هش): network-first + fallback کش
  e.respondWith(
    fetch(req)
      .then((res) => putInCache(req, res))
      .catch(() => caches.match(req).then((hit) => hit || Response.error()))
  );
});
