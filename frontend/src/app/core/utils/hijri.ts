/**
 * تقویم هجری قمری (طبیعی/تابلویی — چرخۀ ۳۰ ساله، همان الگوریتم jalaali-js Islamic).
 * با System.Globalization.HijriCalendar سمت بکند یکسان است؛ پس تاریخ مناسبت‌های هجری
 * که روی گرید جلالی نمایش داده می‌شود با محاسبات سرور هم‌خوان است.
 * ⚠️ فقط برای لایهٔ نمایش است؛ ذخیره‌سازی همچنان ISO میلادی است.
 */

export interface HijriDate {
  iy: number; // سال هجری
  im: number; // ماه (۱ محرم ... ۱۲ ذی‌الحجه)
  id: number; // روز
}

export const HIJRI_MONTHS = [
  'محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الثانی', 'جمادی‌الاول', 'جمادی‌الثانی',
  'رجب', 'شعبان', 'رمضان', 'شوال', 'ذی‌القعده', 'ذی‌الحجه'
];

const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

function div(a: number, b: number): number { return Math.trunc(a / b); }
function mod(a: number, b: number): number { return a - Math.trunc(a / b) * b; }

function islCal(iy: number, withoutLeap = false): { leap: number; gy: number; march: number } {
  const bl = BREAKS.length;
  const gy = iy + 622;
  let leapI = -14;
  let jp = BREAKS[0];
  let jump = 0;

  if (iy < jp || iy >= BREAKS[bl - 1]) throw new Error(`Invalid Hijri year ${iy}`);

  for (let i = 1; i < bl; i += 1) {
    const jm = BREAKS[i];
    jump = jm - jp;
    if (iy < jm) break;
    leapI = leapI + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = iy - jp;

  leapI = leapI + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapI += 1;

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapI - leapG;

  if (withoutLeap) return { leap: 0, gy, march };

  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;

  return { leap, gy, march };
}

/** JDN = روز شمار Julian؛ گرجی (3, march) به‌عنوان مبدأ. */
function g2d(gy: number, gm: number, gd: number): number {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4)
    + div(153 * mod(gm + 9, 12) + 2, 5)
    + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): { gy: number; gm: number; gd: number } {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

/** هجری ← JDN. */
function i2d(iy: number, im: number, id: number): number {
  const r = islCal(iy);
  return g2d(r.gy, 3, r.march) + (im - 1) * 30 + id - 1 + div(im + 10, 12) + 19;
}

/** JDN ← هجری. */
function d2i(jdn: number): HijriDate {
  const gy = d2g(jdn).gy;
  let iy = gy - 622;
  const r = islCal(iy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) return { iy, im: div(k, 30) + 1, id: mod(k, 30) + 1 };
    k -= 186;
  } else {
    iy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { iy, im: 7 + div(k, 30), id: mod(k, 30) + 1 };
}

/** Date میلادی (محلی) ← هجری قمری. */
export function toHijri(date: Date): HijriDate {
  return d2i(g2d(date.getFullYear(), date.getMonth() + 1, date.getDate()));
}

/** هجری (ماه/روز) ← Date میلادی (نیمه‌شب محلی) برای همان سال هجری. */
export function fromHijri(h: HijriDate): Date {
  const g = d2g(i2d(h.iy, h.im, h.id));
  return new Date(g.gy, g.gm - 1, g.gd);
}

/**
 * همۀ افتاده‌های یک مناسبت هجری (ماه/روز) در بازۀ [from, to] (Date محلی).
 * چون ماه قمری کوتاه‌تر است، مناسبت هجری ممکن است دو بار در یک سال شمسی بیفتد.
 */
export function hijriOccurrences(im: number, id: number, from: Date, to: Date): Date[] {
  const results: Date[] = [];
  const years = new Set<number>([toHijri(from).iy, toHijri(to).iy]);
  for (const iy of years) {
    try {
      const d = fromHijri({ iy, im, id });
      if (d >= from && d <= to) results.push(d);
    } catch {
      // سال خارج از دامنۀ تقویم — نادیده گرفته می‌شود.
    }
  }
  return results.sort((a, b) => a.getTime() - b.getTime());
}
