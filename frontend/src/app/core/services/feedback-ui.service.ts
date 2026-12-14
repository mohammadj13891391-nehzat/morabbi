import { Injectable, signal } from '@angular/core';

/**
 * وضعیت مشترک ویجت بازخورد: باز/بسته شدن و پیش‌پرکردن متن
 * (از پیام خطا، حالت خالی جستجو یا بعد از ذخیرهٔ فرم).
 */
@Injectable({ providedIn: 'root' })
export class FeedbackUiService {
  readonly open = signal(false);
  readonly prefill = signal<{ message?: string; category?: string } | null>(null);

  /** آخرین خطای HTTP برای پیشنهاد «گزارش این مشکل». */
  readonly lastError = signal<string | null>(null);

  /** حباب کوتاه روی دکمهٔ شناور (مثلاً بعد از ذخیرهٔ موفق فرم). */
  readonly nudge = signal<string | null>(null);

  openWith(prefill?: { message?: string; category?: string }): void {
    this.prefill.set(prefill ?? null);
    this.nudge.set(null);
    this.open.set(true);
  }

  /** پیشنهاد یک‌خطی غیرمزاحم: متن حباب + پیش‌پرکردن هنگام باز شدن. */
  nudgeWith(text: string, prefill?: { message?: string; category?: string }): void {
    this.prefill.set(prefill ?? null);
    this.nudge.set(text);
  }

  close(): void {
    this.open.set(false);
  }
}
