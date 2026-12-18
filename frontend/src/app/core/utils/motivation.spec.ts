import { MOTIVATION_QUOTES, TARBIYATI_TERMS, dayIndex, pickQuote, pickTerm } from './motivation';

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
});
