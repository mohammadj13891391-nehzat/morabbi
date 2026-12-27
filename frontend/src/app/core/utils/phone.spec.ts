import { isValidMobile, normalizePhone, toLatinDigits } from './phone';

describe('phone utils', () => {
  it('converts Persian and Arabic digits', () => {
    expect(toLatinDigits('۰۹۱۲۱۱۱۰۰۰۱')).toBe('09121110001');
    expect(toLatinDigits('٠٩١٢')).toBe('0912');
    expect(toLatinDigits('a1ب2')).toBe('12');
  });

  it('normalizes mobile prefixes', () => {
    expect(normalizePhone('09121110001')).toBe('09121110001');
    expect(normalizePhone('9121110001')).toBe('09121110001');
    expect(normalizePhone('+989121110001')).toBe('09121110001');
    expect(normalizePhone('۰۰۹۸۹۱۲۱۱۱۰۰۰۱')).toBe('09121110001');
    expect(normalizePhone(' 0912-111-00-01 ')).toBe('09121110001');
    expect(normalizePhone('abc')).toBe('');
    expect(normalizePhone(null)).toBe('');
  });

  it('validates mobile numbers', () => {
    expect(isValidMobile('۰۹۱۲۱۱۱۰۰۰۱')).toBe(true);
    expect(isValidMobile('9121110001')).toBe(true);
    expect(isValidMobile('12345')).toBe(false);
    expect(isValidMobile('')).toBe(false);
  });
});
