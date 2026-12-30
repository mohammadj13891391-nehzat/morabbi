import {
  CHECKLIST_TEXT_MAX,
  describeEvalChecklist,
  emptyEvalChecklist,
  evalChecklistProgress,
  EVAL_SECTIONS,
  isEvalChecklistEmpty,
  isOnePlusOneSatisfied,
  parseEvalChecklist,
  serializeEvalChecklist,
  suggestSections
} from './eval-review';

describe('چک‌لیست بازبین ارزیاب (سنجش چهاربخشی + بازخورد سازنده)', () => {
  it('چهار بخش کتاب با همان ترتیب سنجش ماشینی است', () => {
    expect(EVAL_SECTIONS.map((s) => s.key)).toEqual(['title', 'summary', 'body', 'recommendations']);
    expect(EVAL_SECTIONS.every((s) => !!s.label && !!s.hint)).toBe(true);
  });

  it('چک‌لیست خالی برابر هیچی است؛ نه یک شیء توخالی', () => {
    const blank = emptyEvalChecklist();
    expect(isEvalChecklistEmpty(blank)).toBe(true);
    expect(serializeEvalChecklist(blank)).toBeNull();
  });

  it('تنها تیک‌ها یا تنها متن‌ها هم «ثبت‌شده» حساب می‌شوند', () => {
    const blank = emptyEvalChecklist();
    const onlyTick = { ...blank, sections: { ...blank.sections, body: true } };
    expect(serializeEvalChecklist(onlyTick)).toContain('"body":true');
    // اما تیک‌تنها «۱+۱» را برای انتشار نهایی راضی نمی‌کند
    expect(isOnePlusOneSatisfied(onlyTick)).toBe(false);

    const onlyText = { ...blank, improvements: 'کوتاه‌نویسی' };
    expect(isEvalChecklistEmpty(onlyText)).toBe(false);
    const json = serializeEvalChecklist(onlyText);
    expect(json).not.toBeNull();
    expect(json).toContain('"strengths":""');
    expect(json).not.toContain('undefined');
  });

  it('خروجی با قرارداد بکند یکی است: sections + strengths + improvements', () => {
    const c = {
      sections: { title: true, summary: true, body: false, recommendations: true },
      strengths: 'مشاهدهٔ دقیق رفتار',
      improvements: 'توصیه‌ها عملیاتی‌تر شود'
    };
    const parsed = parseEvalChecklist(serializeEvalChecklist(c));
    expect(parsed).toEqual(c);
    expect(evalChecklistProgress(parsed!)).toEqual({ done: 3, total: 4 });
  });

  it('JSON خراب یا نامعتبر چک‌لیستی نمی‌سازد (دادهٔ ساختگی نه)', () => {
    expect(parseEvalChecklist(null)).toBeNull();
    expect(parseEvalChecklist('   ')).toBeNull();
    expect(parseEvalChecklist('{oops')).toBeNull();
    expect(parseEvalChecklist('[1,2]')).toBeNull();
    expect(parseEvalChecklist('"متن"')).toBeNull();
  });

  it('فیلدهای ناشناخته یا نوع غلط نادیده گرفته می‌شوند و نمی‌شکنند', () => {
    const c = parseEvalChecklist(
      JSON.stringify({
        sections: { title: 'بله', summary: true, hacked: 1 },
        strengths: 42,
        improvements: null,
        extra: { a: 1 }
      })
    );
    expect(c).not.toBeNull();
    expect(c!.sections.title).toBe(false);
    expect(c!.sections.summary).toBe(true);
    expect((c!.sections as Record<string, unknown>).hacked).toBeUndefined();
    expect(c!.strengths).toBe('');
    expect(c!.improvements).toBe('');
  });

  it('متن بلندتر از سقف بریده می‌شود تا سقف بکند (۲۰۰۰) نشکند', () => {
    const long = 'ب'.repeat(CHECKLIST_TEXT_MAX + 500);
    const c = parseEvalChecklist(JSON.stringify({ sections: { body: true }, strengths: long }));
    expect(c!.strengths.length).toBe(CHECKLIST_TEXT_MAX);
  });

  it('پیشنهاد خودکار فقط تیک‌ها را از متن گزارش می‌خواند', () => {
    const full = suggestSections({
      subject: 'جلسهٔ توکل',
      summary: 'هفت نفر آمدند و رویهٔ توکل بحث شد.',
      content: new Array(12).fill('فعالیت').join(' ') + ' در پایان جمع‌بندی شد',
      recommendations: 'برای جلسهٔ بعد وقت بیشتری بگذار.'
    });
    expect(full).toEqual({ title: true, summary: true, body: true, recommendations: true });

    const weak = suggestSections({ subject: '', summary: '', content: '', recommendations: '' });
    expect(Object.values(weak)).toEqual([false, false, false, false]);
  });

  it('یک خط خلاصه برای جدول سابقۀ ارزیابی (فارسی، بدون ستون پنهان)', () => {
    const json = serializeEvalChecklist({
      sections: { title: true, summary: true, body: true, recommendations: false },
      strengths: 'دقت در مشاهده',
      improvements: 'کوتاه‌نویسی خلاصه'
    });
    expect(describeEvalChecklist(json)).toBe('بازبین ۳ از ۴ بخش • قوت: دقت در مشاهده • بهبود: کوتاه‌نویسی خلاصه');
    expect(describeEvalChecklist(null)).toBe('');
    expect(describeEvalChecklist('{}')).toBe('بازبین ۰ از ۴ بخش');
  });

  it('قانون ۱+۱: با یک متن (حتی فاصله‌دارِ بدون محتوا رد) و بدون متن رد؛ هم‌قرارداد بکند', () => {
    const blank = emptyEvalChecklist();
    expect(isOnePlusOneSatisfied(blank)).toBe(false);
    expect(isOnePlusOneSatisfied({ ...blank, strengths: '   ' })).toBe(false);
    expect(isOnePlusOneSatisfied({ ...blank, improvements: '  یک پیشنهاد عملی  ' })).toBe(true);
    expect(isOnePlusOneSatisfied({ ...blank, strengths: 'دیدن جزئیات' })).toBe(true);
  });
});
