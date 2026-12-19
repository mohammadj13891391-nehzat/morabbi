import { toFaDigits } from './jalali';

/**
 * سنجش گزارش بر پایۀ کتاب «أصول و روش گزارش‌نویسی نهضت تربیتی حضرت سیدالشهدا (ع)»:
 * گزارش کامل = عنوان + خلاصۀ کوتاه («چشم‌گیرترین بخش») + بدنه («اصلی‌ترین بخش») + توصیه‌ها.
 * اصل «کاربردی بودن»: توصیه‌ای که نباشد، گزارشی که فقط شرح حال است.
 * معماری: داده خالص + تابع خالص (بدون Angular) تا در هر وب‌اپی قابل استفاده باشد و تست‌پذیر بماند.
 */
export interface ReportCheck {
  ok: boolean;
  text: string;
}

export interface ReportReviewInput {
  subject: string;
  summary: string;
  content: string;
  recommendations: string;
}

/** کتاب: «خلاصه باید تا حد امکان کوتاه باشد» — ۶۰ واژه سقف عملی همان حد. */
export const SUMMARY_MAX_WORDS = 60;
/** بدنه‌ای که کمتر از ۱۰ واژه باشد عملاً وقایع را نقل نمی‌کند. */
export const BODY_MIN_WORDS = 10;

const words = (s: string | null | undefined): number => {
  const t = (s ?? '').trim();
  return t ? t.split(/\s+/).length : 0;
};

export function reviewReport(f: ReportReviewInput): ReportCheck[] {
  const title = (f.subject ?? '').trim();
  const s = words(f.summary);
  const c = words(f.content);
  const rec = (f.recommendations ?? '').trim();
  return [
    {
      ok: !!title,
      text: title ? 'عنوان دارد — «عنوان، شروع مسیر»' : 'عنوان ندارد؛ یک عنوان کوتاه بگذار'
    },
    {
      ok: s > 0 && s <= SUMMARY_MAX_WORDS,
      text:
        s === 0
          ? 'خلاصه ندارد — «خلاصه، چشم‌گیرترین بخش» است'
          : s > SUMMARY_MAX_WORDS
            ? `خلاصه ${toFaDigits(s)} واژه است؛ کتاب می‌گوید «تا حدّ امکان کوتاه»`
            : 'خلاصه کوتاه و مناسب است'
    },
    {
      ok: c >= BODY_MIN_WORDS,
      text: c >= BODY_MIN_WORDS ? 'بدنۀ گزارش (اصلی‌ترین بخش) پر شده' : 'بدنۀ گزارش را بنویس — بخش اصلی‌ترین، بدنه است'
    },
    {
      ok: !!rec,
      text: rec ? 'توصیه‌ها دارد (راهی برای بهبود)' : 'حداقل یک پیشنهاد کاربردی بنویس (یا صریحاً «ندارد»)'
    }
  ];
}

/** چند مورد از چهار اصل کتاب رعایت شده؟ (برای پیام «✓ نوشته شد») */
export function reviewScore(checks: ReportCheck[]): { done: number; total: number } {
  return { done: checks.filter((c) => c.ok).length, total: checks.length };
}
