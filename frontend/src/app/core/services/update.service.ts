import { Injectable } from '@angular/core';

/**
 * آشکارساز نسخۀ جدید اپ (بدون بستن کامل اپ).
 *
 * اپ SPA است: تا بسته نشود، index.html دوباره خوانده نمی‌شود و نسخۀ جدیدِ
 * مستقرشده روی سرور دیده نمی‌شود. این سرویس هر ۱۰ دقیقه index.html را با
 * cache-bust از سرور می‌خواند، هش main-XXXX.js را با نسخۀ در حال اجرا مقایسه
 * می‌کند و در صورت تفاوت، نوار «به‌روزرسانی» نشان می‌دهد.
 * (استراتژی خود سرویس‌ورکر هم network-first است؛ این فقط برای نشست بازِ SPA است.)
 */
@Injectable({ providedIn: 'root' })
export class UpdateService {
  private shown = false;

  /** اجرای یک‌باره از AppComponent. */
  start(): void {
    if (typeof window === 'undefined') return;
    const current = this.currentHash();
    if (!current) return; // مثلاً در حالت dev با script بدون هش
    const base = document.querySelector('base')?.getAttribute('href') || '/';
    const check = () => {
      fetch(`${base}index.html?_up=${Date.now()}`, { cache: 'no-store' })
        .then((r) => r.text())
        .then((html) => {
          const m = html.match(/main-[A-Z0-9]+\.js/);
          if (m && m[0] !== current) this.showBanner();
        })
        .catch(() => {}); // آفلاین/خطا → بی‌سروصدا
    };
    window.setTimeout(check, 60_000); // بار اول یک دقیقه بعد (شلوغی اولیه کمتر)
    window.setInterval(check, 10 * 60_000);
  }

  /** هش main-XXXX.js همۀ فایل‌هایی که همین حالا لود شده‌اند. */
  private currentHash(): string | null {
    for (const s of Array.from(document.querySelectorAll('script[src]'))) {
      const m = s.getAttribute('src')?.match(/main-[A-Z0-9]+\.js/);
      if (m) return m[0];
    }
    return null;
  }

  private showBanner(): void {
    if (this.shown || document.getElementById('morabbi-update-bar')) return;
    this.shown = true;
    const bar = document.createElement('div');
    bar.id = 'morabbi-update-bar';
    bar.dir = 'rtl';
    bar.style.cssText =
      'position:fixed;bottom:14px;inset-inline:12px;z-index:9999;display:flex;' +
      'align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;' +
      'background:#0f766e;color:#fff;border-radius:12px;box-shadow:0 4px 16px rgba(0,0,0,.35);' +
      "font:14px/1.6 Tahoma,system-ui,sans-serif;";
    const label = document.createElement('span');
    label.textContent = 'نسخۀ جدید اپ آماده است.';
    const btn = document.createElement('button');
    btn.textContent = '🔄 به‌روزرسانی';
    btn.style.cssText =
      'flex:none;background:#fff;color:#0f766e;border:0;border-radius:8px;' +
      'padding:6px 14px;font:700 13px Tahoma,system-ui,sans-serif;cursor:pointer;';
    btn.addEventListener('click', () => {
      // نسخهٔ تازه‌خوانده‌شدهٔ index باید سرویس‌ورکر را هم فعال‌سازی تازه کند.
      window.location.reload();
    });
    bar.append(label, btn);
    document.body.appendChild(bar);
  }
}
