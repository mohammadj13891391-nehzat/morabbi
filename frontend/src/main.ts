import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';
import { applySavedTheme } from './app/core/services/theme.service';

// تمِ ذخیره‌شده را پیش از bootstrap روی <html> بگذار تا صفحه با تم درست بالا بیاید (بدون FOUC) — #11
applySavedTheme();

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));

// PWA: ثبت service worker
// اپ روی زیرمسیر /morabi/ دیپلوی می‌شود؛ پس مسیر SW و scope باید از <base href>
// گرفته شود (نه '/' ثابت)، وگرنه register روی ریشهٔ دامنه به 404 می‌خورد.
// در dev (localhost) ثبت نمی‌شود تا کشِ shell جلوی دیدن تغییرات را نگیرد.
const isDevHost = ['localhost', '127.0.0.1'].includes(location.hostname);
if ('serviceWorker' in navigator && window.location.protocol.startsWith('http') && !isDevHost) {
  window.addEventListener('load', () => {
    const base = new URL(document.baseURI, location.href).pathname; // "/morabi/" یا "/"
    // کوئری cache-bust: تا مرورگر هر بار sw.js را از شبکه بگیرد و نسخهٔ کهنهٔ SW
    // (با کش قدیمی) قفل نشود. بدون آن، بعد از دیپلوی ممکن است SW کهنه بماند.
    navigator.serviceWorker.register(`${base}sw.js?v=5`, { scope: base }).catch((err) => console.warn('SW register failed', err));
  });
}
