import { Injectable, signal } from '@angular/core';

/** کلید ذخیرهٔ انتخاب کاربر در localStorage. */
const THEME_KEY = 'morabbi_theme';

export type ThemeMode = 'light' | 'dark';

/**
 * تم روشن/شب (#11): دادهٔ کاربر روی <html data-theme> اعمال می‌شود
 * و متغیرهای CSS در styles.scss بر اساس آن مقدار می‌گیرند.
 * اولویت: انتخاب ذخیره‌شدهٔ کاربر ← تنظیم سیستم‌عامل (prefers-color-scheme) ← روشن.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly mode = signal<ThemeMode>(this.readInitial());

  toggle(): void {
    this.set(this.mode() === 'dark' ? 'light' : 'dark');
  }

  set(mode: ThemeMode): void {
    this.mode.set(mode);
    try {
      localStorage.setItem(THEME_KEY, mode);
    } catch {
      // localStorage در دسترس نیست (حریم خصوصی) — فقط در همین جلسه اثر می‌کند.
    }
    this.applyToDom(mode);
  }

  private readInitial(): ThemeMode {
    return readSavedTheme();
  }

  private applyToDom(mode: ThemeMode): void {
    document.documentElement.dataset.theme = mode;
  }
}

/** تمِ ذخیره‌شده (یا پیش‌فرضِ سیستم‌عامل) را برمی‌گرداند — بدون عارضهٔ جانبی. */
export function readSavedTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark';
  return 'light';
}

/**
 * قبل از bootstrap صدا زده می‌شود (main.ts) تا تمِ ذخیره‌شده
 * بدون چشمک‌زدن (FOUC) روی <html> بنشیند.
 */
export function applySavedTheme(): ThemeMode {
  const mode = readSavedTheme();
  document.documentElement.dataset.theme = mode;
  return mode;
}