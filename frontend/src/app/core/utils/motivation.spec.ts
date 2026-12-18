import { MOTIVATION_QUOTES, TARBIYATI_TERMS, dayIndex, pickQuote, pickSituationalQuote, pickTerm, quoteSituationFrom } from './motivation';

describe('motivation', () => {
  it('برای هر نوع فرم، نقل معتبر همان نوع را انتخاب می‌کند', () => {
    for (let seed = 0; seed < 30; seed++) {
      expect(pickQuote('plan', seed).kinds).toContain('plan');
      expect(pickQuote('report', seed).kinds).toContain('report');
    }
  });

  it('انتخاب در یک روز پایدار است', () => {
    const idx = dayIndex();
    expect(pickQuote('plan')).toEqual(pickQuote('plan', idx));
  });

  it('بین روزهای مختلف می‌چرخد', () => {
    const a = pickQuote('plan', 1).text;
    const b = pickQuote('plan', 2).text;
    expect(a).not.toEqual(b);
  });

  it('همهٔ نقل‌ها متن و منبع دارند', () => {
    for (const q of MOTIVATION_QUOTES) {
      expect(q.text.length).toBeGreaterThan(10);
      expect(q.source.length).toBeGreaterThan(1);
      expect(q.kinds.length).toBeGreaterThan(0);
    }
  });

  it('واژۀ تربیتی: پایدار در یک روز، چرخنده بین روزها، و همه پُرمحتوا', () => {
    const idx = dayIndex();
    expect(pickTerm()).toEqual(pickTerm(idx));
    expect(pickTerm(1).term).not.toEqual(pickTerm(2).term);
    for (const t of TARBIYATI_TERMS) {
      expect(t.term.length).toBeGreaterThan(1);
      expect(t.meaning.length).toBeGreaterThan(20);
    }
  });

  it('نقل وضعیت‌محور: برای هر وضعیتی، نقل همان وضعیت را می‌دهد', () => {
    for (const kind of ['plan', 'report'] as const) {
      expect(pickSituationalQuote(kind, 'late').situation).toBe('late');
      expect(pickSituationalQuote(kind, 'praised').situation).toBe('praised');
    }
    // fresh: برای report نقل مخصوص دارد، برای plan هم دارد
    expect(pickSituationalQuote('report', 'fresh').situation).toBe('fresh');
    expect(pickSituationalQuote('plan', 'fresh').situation).toBe('fresh');
  });

  it('وضعیت normal به نقل روزانه برمی‌گردد', () => {
    expect(pickSituationalQuote('plan', 'normal', 5)).toEqual(pickQuote('plan', 5));
  });

  it('وضعیت از آخرین ثبت: بدون سابقه fresh، وقفۀ ≥۳ روز late، درجریان normal', () => {
    const now = new Date('2026-06-10T12:00:00Z');
    expect(quoteSituationFrom(null, now)).toBe('fresh');
    expect(quoteSituationFrom(new Date(now.getTime() - 1 * 86_400_000).toISOString(), now)).toBe('normal');
    expect(quoteSituationFrom(new Date(now.getTime() - 2.9 * 86_400_000).toISOString(), now)).toBe('normal');
    expect(quoteSituationFrom(new Date(now.getTime() - 3.1 * 86_400_000).toISOString(), now)).toBe('late');
    expect(quoteSituationFrom('garbage', now)).toBe('normal');
  });
});
