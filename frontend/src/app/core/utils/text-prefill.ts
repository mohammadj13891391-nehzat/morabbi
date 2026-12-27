/**
 * تبدیل متن آزاد/ورد به مقادیر فیلدهای فرم (بازخورد #۷).
 * الگوریتم: هر خط که «تیتر» باشد (کوتاه و شامل کلیدواژه) شروع یک بخش است؛
 * خطوط بعدی تا تیتر بعدی به همان فیلد می‌چسبند. فیلدهای پرشده بازنویسی نمی‌شوند.
 */

export interface PrefillRule {
  key: string;
  label: string;
  /** کلیدواژه‌های تیتر (به شکل نرمال‌شده؛ containment بررسی می‌شود) */
  keywords: string[];
}

export interface PrefillResult {
  /** فیلدهایی که مقدار تازه گرفتند */
  filled: string[];
  /** تیترهایی که پیدا شدند ولی فیلد از قبل پر بود (دست نخورد) */
  skipped: string[];
  /** متنی که هیچ تیتر شناخته‌شده‌ای نداشت */
  leftover: string;
}

/** نرمال‌سازی فارسی/عربی برای مقایسهٔ تیترها. */
export function normFa(s: string): string {
  return s
    .replace(/[\u064B-\u0652\u0670]/g, '')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/\u200c/g, ' ')
    .replace(/[۰-۹٠-٩0-9]/g, '')
    .replace(/[:.،,()\-–—*•#[\]"«»']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * تشخیص خط تیتر: یا «تیتر: متن» باشد (کلیدواژه قبل از دونقطه)
 * یا خط کوتاه (≤۳ کلمه) که با کلیدواژه شروع می‌شود.
 */
function ruleForHeading(line: string, rules: PrefillRule[]): PrefillRule | null {
  const colonAt = line.search(/[:：]/);
  const h = normFa(colonAt >= 0 ? line.slice(0, colonAt) : line);
  if (!h || h.length > 45) return null;
  if (colonAt < 0 && h.split(' ').length > 3) return null;
  for (const r of rules) {
    for (const k of r.keywords) {
      const nk = normFa(k);
      if (nk && (h === nk || h.startsWith(nk + ' '))) return r;
    }
  }
  return null;
}

/**
 * text را با rules تجزیه و در getter/setter فیلدها می‌ریزد.
 * getter/setter را فرم می‌دهد تا شکل ذخیرۀ مقادیر با خود فرم باشد.
 */
export function prefillFromText(
  text: string,
  rules: PrefillRule[],
  get: (key: string) => string,
  set: (key: string, value: string) => void
): PrefillResult {
  const filled: string[] = [];
  const skipped: string[] = [];
  const collected = new Map<string, string[]>();
  const loose: string[] = [];

  let current: PrefillRule | null = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/[\t\u00a0\u2000-\u200b]/g, ' ').trim();
    if (!line) continue;
    const rule = ruleForHeading(line, rules);
    if (rule) {
      current = rule;
      const rest = normFa(line);
      const body = line.replace(/^[^:：]*[:：]\s*/, ''); // اگر «تیتر: متن» در یک خط بود
      const inline = body.length !== line.length ? body.trim() : '';
      const afterColon = inline && normFa(inline) !== rest ? inline : '';
      if (afterColon) push(collected, rule.key, afterColon);
      continue;
    }
    if (current) push(collected, current.key, line);
    else loose.push(line);
  }

  for (const [key, lines] of collected) {
    const value = lines.join('\n');
    const rule = rules.find((r) => r.key === key)!;
    if (get(key) && get(key).trim()) {
      skipped.push(rule.label);
      continue;
    }
    set(key, value);
    filled.push(rule.label);
  }

  return { filled, skipped, leftover: loose.join('\n') };
}

function push(map: Map<string, string[]>, key: string, value: string): void {
  const arr = map.get(key) ?? [];
  arr.push(value);
  map.set(key, arr);
}

/** قواعد طرح درس — ترتیب مهم است (تیترهای مبهم‌تر بعد از خاص‌ها). */
export const LESSON_PLAN_RULES: PrefillRule[] = [
  { key: 'generalObjective', label: 'هدف کلی', keywords: ['هدف کلی', 'اهداف کلی', 'هدف کلان'] },
  { key: 'behavioralObjectives', label: 'اهداف رفتاری', keywords: ['اهداف رفتاری', 'هدف رفتاری'] },
  { key: 'objectives', label: 'اهداف', keywords: ['اهداف جزئی', 'اهداف', ' اهداف'] },
  { key: 'subHeadings', label: 'زیرمباحث', keywords: ['زیرمباحث', 'زیر موضوع', 'زیرموضوع', 'سرفصل'] },
  { key: 'prerequisites', label: 'پیش‌نیازها', keywords: ['پیش نیاز', 'پيشنياز', 'پيش نياز', 'پیش‌نیاز'] },
  { key: 'diagnosticEvaluation', label: 'ارزیابی تشخیصی', keywords: ['ارزیابی تشخیصی', 'ارزشیابی تشخیصی'] },
  { key: 'preparationPhase', label: 'مرحله آمادگی', keywords: ['آمادگی', 'مرحله آمادگی'] },
  { key: 'introductionPhase', label: 'مرحله مقدمه‌سازی', keywords: ['مقدمه', 'مرحله مقدمه', 'مرحله مقدمه‌سازی'] },
  { key: 'summaryPhase', label: 'مرحله جمع‌بندی', keywords: ['جمع بندی', 'مرحله جمع‌بندی', 'مرحله جمع بندی'] },
  { key: 'evaluationSelf', label: 'ارزیابی خود', keywords: ['خودارزیابی', 'خود ارزىابی', 'ارزیابی خود'] },
  { key: 'evaluationPhase', label: 'مرحله ارزشیابی', keywords: ['ارزشیابی', 'ارزیابی'] },
  { key: 'supplementaryActivities', label: 'فعالیت‌های تکمیلی', keywords: ['فعالیت تکمیلی', 'فعالیت هاي تکميلي', 'فعالیت اضافه', 'تکالیف'] },
  { key: 'presentationPhase', label: 'مرحله ارائه', keywords: ['ارائه', 'مرحله ارائه'] },
  { key: 'teachingMethod', label: 'روش تدریس', keywords: ['روش تدریس', 'روشهاي تدریس', 'روش‌های تدریس'] },
  { key: 'teachingAids', label: 'وسایل کمک‌آموزشی', keywords: ['وسایل', 'ابزار', 'رسانه'] },
  { key: 'evaluationQuestions', label: 'سؤالات ارزشیابی', keywords: ['سوالات', 'سؤالات', 'پرسش های', 'پرسشهای'] },
  { key: 'contentOutline', label: 'طرح محتوا', keywords: ['طرح محتوا', 'محتویات'] },
  { key: 'quranRefs', label: 'ارجاعات قرآنی', keywords: ['ارجاعات قرانی', 'آیات', 'قران کریم', 'منابع قرانی'] },
  { key: 'hadithRefs', label: 'ارجاعات حدیثی', keywords: ['احادیث', 'روایات', 'حدیث', 'كلمة'] },
  { key: 'sources', label: 'منابع', keywords: ['منابع', 'مراجع', 'كتابخانه'] },
  { key: 'stageThinking', label: 'مرحلۀ تفکر', keywords: ['تفكر', 'تعقل'] },
  { key: 'stageDiscussion', label: 'بحث و گفت‌وگو', keywords: ['بحث'] },
  { key: 'stageReporting', label: 'گزارش‌گیری', keywords: ['گزارش گيري', 'گزارش‌گیری'] },
  { key: 'groupEndurance', label: 'گروه استقامتی', keywords: ['استقامتي', 'استقامتی'] },
  { key: 'groupSemiSpeed', label: 'گروه نیمه‌سرعتی', keywords: ['نيمه سرعتي', 'نیمه سرعتی'] },
  { key: 'groupSpeed', label: 'گروه سرعتی', keywords: ['سريعي', 'سرعتي', 'سرعتی'] },
  { key: 'approach', label: 'رویکرد', keywords: ['رويکرد', 'رویکرد'] }
];

/** قواعد گزارش روزانه. */
export const REPORT_RULES: PrefillRule[] = [
  { key: 'subject', label: 'موضوع', keywords: ['موضوع', 'عنوان'] },
  { key: 'summary', label: 'خلاصه', keywords: ['خلاصه'] },
  { key: 'reportPattern', label: 'الگوی گزارش', keywords: ['الگو'] },
  { key: 'reportStyle', label: 'سبک گزارش', keywords: ['سبک', 'شيوه'] },
  { key: 'audience', label: 'مخاطبان', keywords: ['مخاطب'] },
  { key: 'recommendations', label: 'پیشنهادها', keywords: ['پيشنهاد', 'توصيه', 'اقدامات'] },
  { key: 'challenges', label: 'چالش‌ها', keywords: ['چالش', 'مشكل', 'آسیب'] },
  { key: 'solutions', label: 'راهکارها', keywords: ['راهكارها', 'راهكار', 'راه حل', 'راه‌حل'] },
  { key: 'pedagogicalNotes', label: 'نکات تربیتی', keywords: ['نکات', 'توجيهات'] },
  { key: 'stagePresentation', label: 'مرحلۀ ارائه', keywords: ['ارائه', 'مرحلۀ ارائه', 'مرحله ارائه'] },
  { key: 'stageThinking', label: 'مرحلۀ تفکر', keywords: ['تفكر', 'تعقل'] },
  { key: 'stageDiscussion', label: 'بحث و گفت‌وگو', keywords: ['بحث'] },
  { key: 'stageReporting', label: 'گزارش‌گیری', keywords: ['گزارش گيري', 'گزارش‌گيري'] },
  { key: 'groupEndurance', label: 'گروه استقامتی', keywords: ['استقامتي'] },
  { key: 'groupSemiSpeed', label: 'گروه نیمه‌سرعتی', keywords: ['نيمه سرعتي'] },
  { key: 'groupSpeed', label: 'گروه سرعتی', keywords: ['سرعتي'] },
  { key: 'evaluationSelf', label: 'ارزیابی خود', keywords: ['خودارزیابی', 'ارزیابی خود'] },
  { key: 'quranRefs', label: 'ارجاعات قرآنی', keywords: ['آيات', 'قران'] },
  { key: 'hadithRefs', label: 'ارجاعات حدیثی', keywords: ['احاديث', 'روايات', 'حديث'] },
  { key: 'content', label: 'شرح فعالیت‌ها', keywords: ['شرح', 'روند', 'فعالیتها', 'گزارش جلسه', 'گزارش روز', 'نتیجه', 'نتایج'] }
];
