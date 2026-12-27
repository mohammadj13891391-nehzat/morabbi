import { Injectable, OnDestroy, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription } from 'rxjs';

/**
 * باگ #۱۰/#۱۸ (رفتار موبایل): کاربر از گزینه‌های منو (داشبورد، طرح‌درس و…) استفاده می‌کند
 * و «صفحه به پایین» می‌ماند؛ یعنی پس از ناوبری، بخش جدید از وسط/پایین دیده می‌شود نه از بالا.
 *
 * ریشه: این چیدمان به‌خاطر `html, body { height:100% }` در استایل‌های سراسری، اسکرول‌کنندهٔ
 * واقعی‌اش «بدن» است نه پنجره؛ به همین دلیل `window.scrollTo(0,0)` و
 * `withScrollingBehavior('enabled')` (که روی پنجره کار می‌کنند) بی‌اثرند.
 *
 * راه‌حل: پس از هر ناوبریِ موفق (NavigationEnd) محل اسکرولِ بدن/سند را به صفر (بالای صفحه)
 * برمی‌گردانیم تا هر بخش تازه از بالا آغاز شود.
 */
@Injectable({ providedIn: 'root' })
export class ScrollResetService implements OnDestroy {
  private readonly router = inject(Router);
  private readonly sub: Subscription;

  constructor() {
    this.sub = this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) this.resetToTop();
    });
  }

  /** اسکرولِ بدن/سند/پنجره را به بالا برمی‌گرداند (بدن اسکرول‌کنندهٔ واقعی این چیدمان است). */
  private resetToTop(): void {
    if (typeof document === 'undefined') return;
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }
}