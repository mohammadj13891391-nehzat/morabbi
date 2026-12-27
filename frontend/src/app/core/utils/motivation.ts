/**
 * لایۀ انگیزش (قابل انتقال بین اپ‌ها): چراییِ نوشتن + نقل‌های کوتاه موقعیت‌محور.
 * فواید طرح درس عیناً از سند docs/lesson-plan/LESSON_PLAN_GUIDE.md (§۱، چرایی) آمده؛
 * با تغییر سند، این فهرست هم باید هم‌گام شود.
 * معماری: داده خالص + تابع خالص؛ هیچ وابستگی به Angular/DP ندارد تا در نهضت‌پلاس
 * یا هر وب‌اپ دیگری قابل‌استفاده باشد.
 */

export const PLAN_BENEFITS: string[] = [
  'از پراکندگی و بداهه‌گویی جلوگیری می‌کند.',
  'هدف را از وسیله متمایز می‌سازد؛ موضوع، روش و ارزشیابی هم‌راستا می‌مانند.',
  'زمان‌بندی واقع‌بینانه می‌دهد.',
  'تکرارِ برنامه‌ریزی‌شده را ممکن می‌کند.',
  'قابل ارزیابی و قابل اصلاح می‌شود.',
  'برای مربی جایگزین/اضطراری قابل استفاده می‌ماند.',
  'مستندسازی تربیتی (پروندۀ متربی و گزارش‌نویسی) را تغذیه می‌کند.'
];

export const REPORT_BENEFITS: string[] = [
  'پروندۀ متربیان مستند می‌شود؛ ارزیابی بر پایۀ شاهد است، نه حافظه.',
  'خودِ نوشتن، نگاه مربی را تیز می‌کند؛ کاستی‌های اجرا در متن دیده می‌شوند.',
  'حلقۀ بازخورد بسته می‌شود: مدیر می‌تواند دقیق و به‌موقع راهنمایی کند.',
  'مربی جایگزین یا ترم بعدی می‌تواند جریان را ادامه دهد.',
  'خامِ طرح درس بعدی از دل گزارش همین هفته بیرون می‌آید.',
  'پس از یک سال، رشد خودت و حلقه‌ات را ورق می‌زنی.'
];

export type QuoteKind = 'plan' | 'report';

/** وضعیت مربی در لحظۀ بازکردن فرم — نقل باید با وضعیتی‌که هست حرف بزند، نه تزئینی. */
export type QuoteSituation = 'normal' | 'fresh' | 'late' | 'praised';

export interface MotivationQuote {
  /** متن نقل (کوتاه، فارسی یا عربی+ترجمه). */
  text: string;
  /** منبع کوتاه: آیه/روایت/بزرگ. */
  source: string;
  /** برای کدام فرم‌ها معتبر است. */
  kinds: QuoteKind[];
  /** اگر فقط برای وضعیتی خاص است؛ وگرنه برای همه. */
  situation?: QuoteSituation;
}

/** نقل‌های دستچین‌شدۀ کوتاه — با نیت انگیزش در لحظۀ نوشتن، نه تزئین. */
export const MOTIVATION_QUOTES: MotivationQuote[] = [
  {
    text: '«إنَّ اللهَ يُحِبُّ إذا عَمِلَ أحَدُكُم عَمَلًا أنْ يُتقِنَهُ» — خداوند می‌پسندد که کار، استوار و نیکو انجام شود.',
    source: 'پیامبر اکرم (ص)',
    kinds: ['plan', 'report']
  },
  {
    text: '«وَأَعِدُّوا لَهُمْ مَا اسْتَطَعْتُمْ مِنْ قُوَّةٍ» — آماده‌سازی، خودِ بخشی از تربیت است.',
    source: 'قرآن کریم، الأنفال: ۶۰',
    kinds: ['plan']
  },
  {
    text: '«حاسِبوا أنفُسَکُم قَبلَ أن تُحاسَبوا» — نگاشتنِ امروز، حساب‌رسیدن به خود است.',
    source: 'امام علی (ع)',
    kinds: ['report']
  },
  {
    text: '«قَیِّدُوا العِلمَ» — دانشی که نوشته نشود، در دسترسِ فردا نمی‌ماند.',
    source: 'پیامبر اکرم (ص)',
    kinds: ['report', 'plan'],
    situation: 'fresh'
  },
  {
    text: '«مَنْ سَاوَى یَوْمَاهُ فَقَدْ تَغَابَّ» — روزی که چیزی به افزودن ندارد، ضرر کرده است.',
    source: 'امام علی (ع)',
    kinds: ['plan', 'report'],
    situation: 'late'
  },
  {
    text: '«فَإِذَا فَرَغْتَ فَانْصَبْ» — کارِ تمام‌شده، سکوی کارِ بعدی است.',
    source: 'قرآن کریم، الشرح: ۷',
    kinds: ['plan', 'report']
  },
  {
    text: '«خَیْرُ النَّاسِ أنفَعُهُمْ لِلنَّاسِ» — این نوشتن، خدمت به حلقه است.',
    source: 'پیامبر اکرم (ص)',
    kinds: ['plan', 'report']
  },
  {
    text: '«إِنَّمَا الأَعْمَالُ بِالنِّیَّاتِ» — همین که برای رشدِ متربی می‌نویسی، کار معنا پیدا می‌کند.',
    source: 'پیامبر اکرم (ص)',
    kinds: ['plan', 'report']
  },
  {
    text: '«فَإِنَّ مَعَ العُسرِ یُسْراً» — هر گزارشِ صادقانه، گره‌ای را باز می‌کند.',
    source: 'قرآن کریم، الشرح: ۶',
    kinds: ['report']
  },
  {
    text: '«التَّدبیرُ قبلَ العملِ یُؤمِنُ من الفَوْت» — برنامه‌ریزی، ایمن‌بخشِ از دست رفتن است.',
    source: 'امام علی (ع)، غررالحکم',
    kinds: ['plan'],
    situation: 'fresh'
  },
  {
    text: '«أَحَبُّ الأَعْمَالِ إِلَى اللهِ أَدْوَمُهَا وَإِنْ قَلَّ» — تداوم ارزشمندتر از حجم است؛ امروز با همین چند خط برگرد.',
    source: 'پیامبر اکرم (ص)',
    kinds: ['plan', 'report'],
    situation: 'late'
  },
  {
    text: '«إِنَّ اللهَ كَتَبَ الإِحْسَانَ عَلَى كُلِّ شَیْءٍ» — کارِ نیکو به سرحدِ احسان رسید؛ همین دقت را هفتهٔ بعد هم ببند.',
    source: 'پیامبر اکرم (ص)',
    kinds: ['plan', 'report'],
    situation: 'praised'
  }
];

/** شمارهٔ روز (برای چرخش روزانهٔ نقل). */
export function dayIndex(now = new Date()): number {
  return Math.floor(now.getTime() / 86_400_000);
}

/** انتخاب نقلِ روز برای یک فرم؛ پایدار در یک روز، چرخنده بین روزها. */
export function pickQuote(kind: QuoteKind, seed = dayIndex()): MotivationQuote {
  const pool = MOTIVATION_QUOTES.filter((q) => q.kinds.includes(kind));
  const list = pool.length ? pool : MOTIVATION_QUOTES;
  return list[Math.abs(seed) % list.length];
}

/**
 * نقلِ وضعیت‌محور: اگر برای وضعیتی خاص نقلِ دستچین‌شده‌ای هست همان،
 * وگرنه همان نقلِ روز. (اولین طرح هفته / وقفۀ چندروزه / ارزیابی درخشان)
 */
export function pickSituationalQuote(
  kind: QuoteKind,
  situation: QuoteSituation,
  seed = dayIndex()
): MotivationQuote {
  if (situation !== 'normal') {
    const hit = MOTIVATION_QUOTES.find(
      (q) => q.situation === situation && q.kinds.includes(kind)
    );
    if (hit) return hit;
  }
  return pickQuote(kind, seed);
}

/**
 * وضعیت از روی آخرین ثبت (برچسب زمانی localStorage):
 * بدون سابقه → «fresh» (آغاز)؛ وقفۀ ≥۳ روز → «late»؛ در جریان → «normal».
 */
export function quoteSituationFrom(lastIso: string | null, now = new Date()): QuoteSituation {
  if (!lastIso) return 'fresh';
  const t = new Date(lastIso).getTime();
  if (Number.isNaN(t)) return 'normal';
  const days = (now.getTime() - t) / 86_400_000;
  return days >= 3 ? 'late' : 'normal';
}

export interface TarbiyatiTerm {
  /** خودِ واژه. */
  term: string;
  /** معنای کاربردی در زبان تربیتی، یک خط. */
  meaning: string;
}

/** واژگان تربیتیِ روز — ادبیات مشترک مربی را زنده نگه می‌دارد. */
export const TARBIYATI_TERMS: TarbiyatiTerm[] = [
  { term: 'توجیه', meaning: 'جهت‌دهی اوّلِ جلسه: روشن کردن اینکه چرا این مسیر، تا خودِ متربی مقصد را بخواهد.' },
  { term: 'قلبِ وایه', meaning: 'دلِ بیدار و نرم؛ میوۀ تهذیب که زمینهٔ پذیرشِ راهنمایی است، نه فقط حضور جسم.' },
  { term: 'تذکّر', meaning: 'بیدارکردنِ یاد و غفلت‌زدایی؛ کوتاه و به‌جا، نه خطابه.' },
  { term: 'تکریم متربی', meaning: 'آبرومندانه رفتار کردن با شخص، حتی هنگام مواجهه با رفتارِ نادرست.' },
  { term: 'رابطه‌سازی', meaning: 'پیش از هر انتقال مطلب، بستنِ پلِ اعتماد؛ رابطه بستر تربیت است نه تزئین آن.' },
  { term: 'بصیرت', meaning: 'شناختِ دقیقِ مسیر و آسیب‌ها؛ هدف، نمازگزارِ بصیر است نه صرفاً آدمِ با برنامه.' },
  { term: 'الگو', meaning: 'انتقال تربیتی بیشتر از راه دیدنِ مربی است تا شنیدن؛ خودِ الگو، مهم‌ترین «رسانه» جلسه است.' },
  { term: 'محرومیتِ تربیتی', meaning: 'پیامدِ اصلاح‌گر، تنبیهی و تحقیرآمیز نیست؛ برای بیدارکردنِ انتخاب است.' }
];

/** واژۀ تربیتیِ روز؛ پایدار در یک روز، چرخنده بین روزها. */
export function pickTerm(seed = dayIndex()): TarbiyatiTerm {
  return TARBIYATI_TERMS[Math.abs(seed) % TARBIYATI_TERMS.length];
}
