import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection
} from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withHashLocation } from '@angular/router';
import { appRoutes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { AuthService } from './core/services/api.service';
import { ScrollResetService } from './core/services/scroll-reset.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    // بازخورد #۱۰/#۱۸ (رفتار موبایل): اسکرول‌کنندهٔ واقعی این چیدمان «بدن» است (نه پنجره)،
    // پس باگِ «ماندنِ اسکرول پس از ناوبری» را با بازنشانیِ صریحِ محلِ اسکرول در سرویس
    // ScrollResetService رفع می‌کنیم (با `withScrollingBehavior` که روی پنجره کار می‌کند،
    // در این چیدمان بی‌اثر است — به همین دلیل اینجا استفاده نمی‌شود).
    // با `inject` در initializer، نمونهٔ سرویس در راه‌اندازی برنامه ساخته می‌شود تا
    // اشتراکِ رویدادهای مسیر بلافاصله فعال باشد. (بدون `return` تا خروجی `void` بماند؛
    // اگر نمونه برگردانده شود نوعش با امضای ApplicationInitializer نمی‌خواند.)
    provideAppInitializer(() => {
      inject(ScrollResetService);
    }),
    // بازخورد #31: نقشِ کاربر در محلی‌استوریج فقط هنگام ورود ذخیره می‌شود؛ اگر نقشش
    // بعد از ورود تغییر کند (مثلا‌ تأیید شدن «مسئول شعبه» یا تغییر مدیر)، عنوان نمایشی
    // تا ورود بعدی قدیمی می‌ماند. با هر استارت برنامه، پروفاایل را از سرور تازه می‌کنیم
    // (خارج‌خط/توکنِ نامعتبر بی‌ضرر است: خطا نادیده می‌شود و interceptor خروج می‌دهد).
    provideAppInitializer(() => {
      const auth = inject(AuthService);
      if (auth.isAuthenticated()) {
        auth.refreshUser().subscribe({ error: () => {} });
      }
    }),
    provideRouter(appRoutes, withHashLocation()),
    provideHttpClient(withInterceptors([authInterceptor]))
  ]
};
