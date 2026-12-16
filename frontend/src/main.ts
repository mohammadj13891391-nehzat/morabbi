import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));

// PWA: ثبت service worker
// اپ روی زیرمسیر /morabi/ دیپلوی می‌شود؛ پس مسیر SW و scope باید از <base href>
// گرفته شود (نه '/' ثابت)، وگرنه register روی ریشهٔ دامنه به 404 می‌خورد.
// در dev (localhost) ثبت نمی‌شود تا کشِ shell جلوی دیدن تغییرات را نگیرد.
const isDevHost = ['localhost', '127.0.0.1'].includes(location.hostname);
if ('serviceWorker' in navigator && window.location.protocol.startsWith('http') && !isDevHost) {
  window.addEventListener('load', () => {
    const base = new URL(document.baseURI, location.href).pathname; // "/morabi/" یا "/"
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch((err) => console.warn('SW register failed', err));
  });
}
