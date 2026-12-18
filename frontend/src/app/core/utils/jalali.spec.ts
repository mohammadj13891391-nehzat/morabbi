import {
  formatJalali,
  fromJalali,
  isLeapJalaliYear,
  isoFromJalali,
  jalaliFromIso,
  jalaliMonthLength,
  toJalali
} from './jalali';

describe('jalali utils', () => {
  it('converts known Gregorian dates to Jalali', () => {
    expect(toJalali(new Date(2026, 11, 18))).toEqual({ jy: 1405, jm: 9, jd: 27 }); // ۲۷ آذر ۱۴۰۵
    expect(toJalali(new Date(2026, 2, 21))).toEqual({ jy: 1405, jm: 1, jd: 1 });   // نوروز ۱۴۰۵ = ۲۱ مارس ۲۰۲۶
    expect(toJalali(new Date(2026, 2, 20))).toEqual({ jy: 1404, jm: 12, jd: 29 }); // ۱۴۰۴ کبیسه نبود → ۲۹ اسفند
    expect(toJalali(new Date(2025, 2, 21))).toEqual({ jy: 1404, jm: 1, jd: 1 });   // نوروز ۱۴۰۴ = ۲۱ مارس ۲۰۲۵
    expect(toJalali(new Date(2025, 11, 31))).toEqual({ jy: 1404, jm: 10, jd: 10 }); // ۱۰ دی ۱۴۰۴
  });

  it('round-trips both ways', () => {
    for (const d of [new Date(2024, 0, 1), new Date(2026, 5, 30), new Date(2031, 2, 19), new Date(2000, 2, 20)]) {
      const j = toJalali(d);
      expect(fromJalali(j)).toEqual(d);
    }
    for (const j of [{ jy: 1403, jm: 12, jd: 29 }, { jy: 1405, jm: 6, jd: 31 }, { jy: 1380, jm: 1, jd: 1 }]) {
      expect(jalaliFromIso(isoFromJalali(j))).toEqual(j);
    }
  });

  it('handles leap years and month lengths', () => {
    expect(isLeapJalaliYear(1403)).toBe(true);  // ۳۰ اسفند ۱۴۰۳ = ۲۰ مارس ۲۰۲۵
    expect(isLeapJalaliYear(1404)).toBe(false);
    expect(isLeapJalaliYear(1405)).toBe(false);
    expect(jalaliMonthLength(1403, 12)).toBe(30);
    expect(jalaliMonthLength(1404, 12)).toBe(29);
    expect(jalaliMonthLength(1405, 7)).toBe(30);
    expect(jalaliMonthLength(1405, 6)).toBe(31);
  });

  it('formats Persian text', () => {
    expect(formatJalali({ jy: 1405, jm: 9, jd: 27 })).toBe('۲۷ آذر ۱۴۰۵');
  });

  it('parses and emits ISO strings', () => {
    expect(jalaliFromIso('2026-12-18')).toEqual({ jy: 1405, jm: 9, jd: 27 });
    expect(jalaliFromIso('bad')).toBeNull();
    expect(isoFromJalali({ jy: 1405, jm: 9, jd: 27 })).toBe('2026-12-18');
  });
});
