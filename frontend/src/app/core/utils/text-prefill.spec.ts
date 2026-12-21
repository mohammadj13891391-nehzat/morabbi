import { LESSON_PLAN_RULES, normFa, prefillFromText, REPORT_RULES } from './text-prefill';

describe('normFa', () => {
  it('عربی/فارسی و رقم و سجاوند را یکسان می‌کند', () => {
    expect(normFa('۱- هدفِ کلی:')).toBe(normFa('هدف کلی'));
    expect(normFa('مقدمه')).toBe('مقدمه');
  });
});

describe('prefillFromText — طرح درس', () => {
  const doc = [
    'بسمه تعالی',
    '۱- هدف کلی:',
    'آشنایی با صبر',
    'پس از امتحان',
    '۲- ارائه',
    'قصه‌گویی از کتاب',
    '۳- جمع‌بندی:',
    'جمع‌بندی با پرسش',
    '۴- منابع',
    'کتاب نهج‌البلاغه',
    '۵- فعالیت‌های تکمیلی: تکلیف خانه',
    '۶- روش تدریس',
    'پرسش و پاسخ'
  ].join('\n');

  it('تیترها را به فیلدهای درست نگاشت می‌کند', () => {
    const f: Record<string, string> = {};
    const res = prefillFromText(doc, LESSON_PLAN_RULES, (k) => f[k] ?? '', (k, v) => (f[k] = v));
    expect(f.generalObjective).toBe('آشنایی با صبر\nپس از امتحان');
    expect(f.presentationPhase).toBe('قصه‌گویی از کتاب');
    expect(f.summaryPhase).toBe('جمع‌بندی با پرسش');
    expect(f.sources).toBe('کتاب نهج‌البلاغه');
    expect(f.supplementaryActivities).toBe('تکلیف خانه');
    expect(f.teachingMethod).toBe('پرسش و پاسخ');
    // خط بدون تیترِ قبلی → leftover
    expect(res.leftover).toBe('بسمه تعالی');
    expect(res.filled.length).toBe(6);
  });

  it('فیلد پرشده بازنویسی نمی‌شود', () => {
    const f: Record<string, string> = { teachingMethod: 'روش من' };
    const res = prefillFromText(doc, LESSON_PLAN_RULES, (k) => f[k] ?? '', (k, v) => (f[k] = v));
    expect(f.teachingMethod).toBe('روش من');
    expect(res.skipped).toContain('روش تدریس');
  });

  it('تیتر و متن در یک خط («موضوع: …») هم کار می‌کند', () => {
    const f: Record<string, string> = {};
    prefillFromText('خلاصه: گزارش هفتهٔ اول', REPORT_RULES, (k) => f[k] ?? '', (k, v) => (f[k] = v));
    expect(f.summary).toBe('گزارش هفتهٔ اول');
  });
});

describe('prefillFromText — گزارش', () => {
  it('تیتر شماره‌دار با نقطه («۱. موضوع») را هم می‌شناسد (بازخورد #۴۵)', () => {
    const f: Record<string, string> = {};
    const doc = ['۱. موضوع', 'جلسهٔ آموزش صبر', '۲. نتیجه', 'بچه‌ها صبر را در بازی تمرین کردند'].join('\n');
    prefillFromText(doc, REPORT_RULES, (k) => f[k] ?? '', (k, v) => (f[k] = v));
    expect(f.subject).toBe('جلسهٔ آموزش صبر');
    expect(f.content).toBe('بچه‌ها صبر را در بازی تمرین کردند');
  });

  it('چالش/راهکار/پیشنهاد را تفکیک می‌کند', () => {
    const f: Record<string, string> = {};
    const doc = ['موضوع: جلسهٔ معارفه', 'شرح', 'جلسه ساعت ۱۷ برگزار شد', 'چالش‌ها', 'بی‌حوصلی دو نفر', 'راهکارها', 'بازی معرفی'].join('\n');
    prefillFromText(doc, REPORT_RULES, (k) => f[k] ?? '', (k, v) => (f[k] = v));
    expect(f.subject).toBe('جلسهٔ معارفه');
    expect(f.content).toBe('جلسه ساعت ۱۷ برگزار شد');
    expect(f.challenges).toBe('بی‌حوصلی دو نفر');
    expect(f.solutions).toBe('بازی معرفی');
  });
});
