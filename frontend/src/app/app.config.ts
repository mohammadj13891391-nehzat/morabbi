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
    // اشتراکِ رویدادهای مسیر بلافاصله فعال باشد.
    provideAppInitializer(() => inject(ScrollResetService)),
    provideRouter(appRoutes, withHashLocation()),
    provideHttpClient(withInterceptors([authInterceptor]))
  ]
};
