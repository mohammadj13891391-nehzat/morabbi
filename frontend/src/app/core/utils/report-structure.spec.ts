import {
  applyStructureSeed,
  putStructureSeed,
  REPORT_MODEL_SEED_KEY,
  structureSeedFrom,
  takeStructureSeed
} from './report-structure';

/** گزارشی که مدیر الگو کرده — همراه با نام متربی در متن (نباید منتقل شود). */
const modelReport = {
  id: 7,
  subject: 'جلسهٔ توکل — حلقۀ زهرا',
  summary: 'مریم و فاطمه دربارهٔ توکل گفت‌وگو کردند.',
  content: 'اول نام‌وسوره خوانیم. مریم گفت…',
  pedagogicalNotes: 'فاطمه این هفته مضطرب بود.',
  planType: 'weekly',
  reportPattern: 'comparative',
  reportStyle: 'analytical',
  approach: 'پرسش‌محور'
};

describe('برداشت ساختار از گزارش الگو (گنجینۀ مدیران)', () => {
  it('فقط چهار خانۀ ساختاری بیرون می‌آید؛ هیچ متنی از گزارش جدا نمی‌شود', () => {
    const seed = structureSeedFrom(modelReport);
    expect(Object.keys(seed).sort()).toEqual(['approach', 'planType', 'reportPattern', 'reportStyle']);
    expect(JSON.stringify(seed)).not.toContain('مریم');
    expect(JSON.stringify(seed)).not.toContain('زهر');
  });

  it('مقدار خالی یا کهنه به پیش‌فرضِ کتاب برمی‌گردد', () => {
    expect(structureSeedFrom({})).toEqual({
      planType: 'daily',
      reportPattern: 'chronological',
      reportStyle: 'descriptive',
      approach: null
    });
    expect(structureSeedFrom({ planType: '   ', reportPattern: null })).toMatchObject({
      planType: 'daily',
      reportPattern: 'chronological'
    });
  });

  it('اعمال seed فقط ساختار را عوض می‌کند و نوشته‌های کاربر می‌ماند', () => {
    const form = { subject: 'جلسۀ من', content: 'متن من', planType: 'daily', reportPattern: 'chronological', reportStyle: 'descriptive', approach: '' };
    const { form: next, applied } = applyStructureSeed(form, structureSeedFrom(modelReport));

    expect(next).toMatchObject({ planType: 'weekly', reportPattern: 'comparative', reportStyle: 'analytical', approach: 'پرسش‌محور' });
    expect(next.subject).toBe('جلسۀ من');
    expect(next.content).toBe('متن من');
    expect(applied).toEqual(['نوع طرح', 'الگوی گزارش', 'سبک گزارش', 'رویکرد']);
    // form اصلی نباید دست بخورد
    expect(form.planType).toBe('daily');
  });

  it('رویکردِ خالیِ الگو، رویکردِ نوشته‌شدهٔ کاربر را پاک نمی‌کند', () => {
    const { form, applied } = applyStructureSeed({ approach: 'مشارکتی' }, structureSeedFrom({ approach: null }));
    expect(form.approach).toBe('مشارکتی');
    expect(applied).not.toContain('رویکرد');
  });

  it('seed یک‌بارمصرف است: بار دوم چیزی نمی‌دهد', () => {
    putStructureSeed(modelReport);
    expect(sessionStorage.getItem(REPORT_MODEL_SEED_KEY)).toBeTruthy();

    expect(takeStructureSeed()).toMatchObject({ planType: 'weekly', reportStyle: 'analytical' });
    expect(takeStructureSeed()).toBeNull();
  });

  it('seed خراب (JSON باطل) صفحۀ فرم را نمی‌شکند', () => {
    sessionStorage.setItem(REPORT_MODEL_SEED_KEY, '{بی‌سر‌و‌ته');
    expect(takeStructureSeed()).toBeNull();
    expect(sessionStorage.getItem(REPORT_MODEL_SEED_KEY)).toBeNull();
  });
});
