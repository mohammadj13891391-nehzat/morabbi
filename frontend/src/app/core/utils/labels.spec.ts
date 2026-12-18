import { parseJsonList, planTypeLabel, planTypeOptions } from './labels';

describe('parseJsonList', () => {
  it('lists stored as JSON array', () => {
    expect(parseJsonList('["تعریف توکل","نمونه‌ها"]')).toEqual(['تعریف توکل', 'نمونه‌ها']);
  });

  it('empty or null values render as nothing', () => {
    expect(parseJsonList(null)).toEqual([]);
    expect(parseJsonList('')).toEqual([]);
    expect(parseJsonList('[]')).toEqual([]);
    expect(parseJsonList('   ')).toEqual([]);
  });

  it('legacy free text is no longer hidden', () => {
    expect(parseJsonList('تعریف توکل، تفکیک از بی‌تکلیفی')).toEqual([
      'تعریف توکل',
      'تفکیک از بی‌تکلیفی'
    ]);
    expect(parseJsonList('توکل یعنی گره کف را بستن')).toEqual(['توکل یعنی گره کف را بستن']);
  });

  it('broken array text is recovered', () => {
    expect(parseJsonList('["a","b"')).toEqual(['a', 'b']);
  });

  it('drops blank items and non-string entries', () => {
    expect(parseJsonList('[" a ","", 2]')).toEqual(['a', '2']);
  });

  it('objects and numbers are not lists', () => {
    expect(parseJsonList('{"a":1}')).toEqual([]);
    expect(parseJsonList('123')).toEqual([]);
  });
});

describe('نوع طرح (planType)', () => {
  it('biweekly یعنی دوهفته‌ای — فارسی و بی‌حساس به بزرگی حرف', () => {
    expect(planTypeLabel('biweekly')).toBe('دوهفته‌ای');
    expect(planTypeLabel('BIWEEKLY')).toBe('دوهفته‌ای');
    expect(planTypeLabel(' daily ')).toBe('روزانه');
  });

  it('مقدار خالی خط‌تیره و مقدار آزاد عین متن می‌ماند', () => {
    expect(planTypeLabel(null)).toBe('—');
    expect(planTypeLabel('')).toBe('—');
    expect(planTypeLabel('پروژه‌محور')).toBe('پروژه‌محور');
  });

  it('کشویی پنج گزینه دارد و مقدار کهنه را حذف نمی‌کند', () => {
    expect(planTypeOptions().map((o) => o.value)).toEqual(['session', 'daily', 'weekly', 'biweekly', 'monthly']);
    const withLegacy = planTypeOptions('quarterly');
    expect(withLegacy).toHaveLength(6);
    expect(withLegacy[5]).toEqual({ value: 'quarterly', label: 'سایر: quarterly' });
    // مقدار شناخته‌شده گزینهٔ تکراری نمی‌سازد
    expect(planTypeOptions('biweekly')).toHaveLength(5);
  });

  it('مقدار کهنه هنوز انتخاب‌شده می‌ماند (حتی با حرف بزرگ یا فاصله)', () => {
    const mixed = planTypeOptions('Biweekly');
    expect(mixed).toHaveLength(5);
    expect(mixed.find((o) => o.label === 'دوهفته‌ای')!.value).toBe('Biweekly');
    const padded = planTypeOptions('daily ');
    expect(padded.some((o) => o.value === 'daily ')).toBe(true);
    expect(planTypeOptions('متن آزاد').some((o) => o.value === 'متن آزاد')).toBe(true);
  });

  it('همۀ مقادیری که کد می‌نویسد در فهرست کشویی هست', () => {
    for (const v of ['daily', 'session', 'weekly', 'biweekly']) {
      expect(planTypeOptions(v).some((o) => o.value === v)).toBe(true);
    }
  });
});
