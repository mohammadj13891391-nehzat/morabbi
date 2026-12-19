import { BODY_MIN_WORDS, reviewReport, reviewScore, SUMMARY_MAX_WORDS } from './report-review';

const blank = { subject: '', summary: '', content: '', recommendations: '' };

describe('سنجش گزارش (چهار بخش کتاب گزارش‌نویسی)', () => {
  it('گزارش خالی هر چهار اصل را قرمز می‌کند و ترتیب پیام‌ها ثابت است', () => {
    const checks = reviewReport(blank);
    expect(checks.map((c) => c.ok)).toEqual([false, false, false, false]);
    expect(checks.map((c) => c.text)).toEqual([
      'عنوان ندارد؛ یک عنوان کوتاه بگذار',
      'خلاصه ندارد — «خلاصه، چشم‌گیرترین بخش» است',
      'بدنۀ گزارش را بنویس — بخش اصلی‌ترین، بدنه است',
      'حداقل یک پیشنهاد کاربردی بنویس (یا صریحاً «ندارد»)'
    ]);
    expect(reviewScore(checks)).toEqual({ done: 0, total: 4 });
  });

  it('گزارش کامل هر چهار اصل را سبز می‌کند', () => {
    const checks = reviewReport({
      subject: 'جلسهٔ توکل',
      summary: 'هفت نفر بودند و روی توکل گفت‌وگو کردیم.',
      content: new Array(BODY_MIN_WORDS).fill('فعالیت').join(' ') + ' ادامهٔ روایت جلسه',
      recommendations: 'برای جلسهٔ بعد گروه‌بندی را عوض کن.'
    });
    expect(checks.every((c) => c.ok)).toBe(true);
    expect(reviewScore(checks).done).toBe(4);
  });

  it('خلاصهٔ بلند هشدار می‌گیرد (کتاب: تا حدّ امکان کوتاه) — با ذکر شمارۀ واژه', () => {
    const long = new Array(SUMMARY_MAX_WORDS + 1).fill('واژه').join(' ');
    const checks = reviewReport({ ...blank, summary: long });
    expect(checks[1].ok).toBe(false);
    expect(checks[1].text).toBe('خلاصه ۶۱ واژه است؛ کتاب می‌گوید «تا حدّ امکان کوتاه»');
    // لبۀ آستانه: دقیقاً سقف، هنوز قابل قبول است
    expect(reviewReport({ ...blank, summary: new Array(SUMMARY_MAX_WORDS).fill('واژه').join(' ') })[1].ok).toBe(true);
  });

  it('فضای اضافه و خط‌شکن شمارش واژه را تورم نمی‌دهد؛ بدنۀ کوتاه رد می‌شود', () => {
    const checks = reviewReport({
      ...blank,
      summary: '\n   توکل   یعنی گره کف را بستن\n  ',
      content: 'خیلی کوتاه'
    });
    expect(checks[1].ok).toBe(true);
    expect(checks[2].ok).toBe(false);
    expect(reviewScore(checks).done).toBe(1);
  });

  it('فیلدهای تعریف‌نشده (سابقهٔ داده‌های کهنه) خطا نمی‌دهند', () => {
    const checks = reviewReport({
      subject: undefined as unknown as string,
      summary: null as unknown as string,
      content: undefined as unknown as string,
      recommendations: null as unknown as string
    });
    expect(checks.every((c) => c.ok === false)).toBe(true);
  });
});
