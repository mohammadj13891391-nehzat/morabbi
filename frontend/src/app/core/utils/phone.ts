/**
 * یکدست‌سازی شماره تلفن — هم‌رفتار با PhoneNormalizer بکند.
 * بازخورد کاربران: ورود با ارقام فارسی یا شمارهٔ بدون صفر «رمز اشتباه» برمی‌گرداند.
 */

/** ارقام فارسی (۰-۹) و عربی (٠-٩) به لاتین؛ بقیهٔ نویسه‌ها حذف. */
export function toLatinDigits(input: string | null | undefined): string {
  if (!input) return '';
  let out = '';
  for (const ch of input) {
    if (ch >= '0' && ch <= '9') out += ch;
    else if (ch >= '۰' && ch <= '۹') out += String.fromCharCode('0'.charCodeAt(0) + (ch.charCodeAt(0) - '۰'.charCodeAt(0)));
    else if (ch >= '٠' && ch <= '٩') out += String.fromCharCode('0'.charCodeAt(0) + (ch.charCodeAt(0) - '٠'.charCodeAt(0)));
  }
  return out;
}

/**
 * نرمال‌سازی به قالب 0XXXXXXXXXX؛ اگر رقمی نبود رشتهٔ خالی.
 * نمونه: «۰۹۱۲۱۱۱۰۰۰۱»، «912-111-0001»، «+۹۸۹۱۲۱۱۱۰۰۰۱» → «09121110001»
 */
export function normalizePhone(raw: string | null | undefined): string {
  let digits = toLatinDigits(raw);
  if (!digits) return '';
  if (digits.startsWith('0098')) digits = '0' + digits.slice(4);
  else if (digits.startsWith('98') && digits.length === 12) digits = '0' + digits.slice(2);
  if (digits.length === 10 && digits.startsWith('9')) digits = '0' + digits;
  return digits;
}

/** شمارهٔ همراه معتبر: ۱۱ رقم، با 0 شروع شود. */
export function isValidMobile(raw: string | null | undefined): boolean {
  const n = normalizePhone(raw);
  return n.length === 11 && n.startsWith('0');
}
