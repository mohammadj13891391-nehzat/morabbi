import { toFaDigits } from './jalali';
import { reviewReport, type ReportReviewInput } from './report-review';

/**
 * چک‌لیست بازبینِ ارزیاب، بر پایۀ کتاب «أصول و روش گزارش‌نویسی نهضت تربیتی حضرت سیدالشهدا (ع)»:
 * گزارش کامل = عنوان + خلاصه + بدنه + توصیه‌ها؛ و ارزیابیِ خوب فقط نمره نیست،
 * باید «نقطۀ قوت» و «قابل بهبود» را هم بگوید (بازخورد سازنده).
 *
 * قرارداد داده با بکند یکی است (EvaluationService.NormalizeChecklist):
 * { "sections": { "title": bool, "summary": bool, "body": bool, "recommendations": bool },
 *   "strengths": "…", "improvements": "…" }
 *
 * معماری: داده خالص + تابع خالص (بدون Angular) تا تست‌پذیر بماند.
 */
export type EvalSectionKey = 'title' | 'summary' | 'body' | 'recommendations';

export interface EvalChecklist {
  sections: Record<EvalSectionKey, boolean>;
  strengths: string;
  improvements: string;
}

/** هر خانۀ چک‌لیست با راهنمای یک‌خطی از کتاب. */
export const EVAL_SECTIONS: { key: EvalSectionKey; label: string; hint: string }[] = [
  { key: 'title', label: 'عنوان', hint: '«عنوان گزارش، شروع مسیر» — گزارش بی‌عنوان گم می‌شود' },
  { key: 'summary', label: 'خلاصه', hint: '«خلاصۀ گزارش، چشم‌گیرترین بخش» — کوتاه و گویا' },
  { key: 'body', label: 'بدنه', hint: '«اصلی‌ترین بخش، بدنه است» — وقایع، نشانه‌ها، تحلیل' },
  { key: 'recommendations', label: 'توصیه‌ها', hint: '«کاربردی بودن» — راهی برای بهتر شدن' }
];

/** سقف هر متن (بکند مجموعاً تا ۲۰۰۰ نویسه را می‌پذیرد). */
export const CHECKLIST_TEXT_MAX = 400;

export function emptyEvalChecklist(): EvalChecklist {
  return {
    sections: { title: false, summary: false, body: false, recommendations: false },
    strengths: '',
    improvements: ''
  };
}

const bool = (v: unknown): boolean => v === true;
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/**
 * چک‌لیست ذخیره‌شده را می‌خواند.
 * خروجی `null` یعنی ارزیابیِ پیش از این قدم، یا دادهٔ خراب — پس چک‌لیستی نشان نمی‌دهیم
 * (دادهٔ ساختگی نمی‌سازیم).
 */
export function parseEvalChecklist(raw: string | null | undefined): EvalChecklist | null {
  const text = (raw ?? '').trim();
  if (!text) return null;
  let node: unknown;
  try {
    node = JSON.parse(text);
  } catch {
    return null;
  }
  if (!node || typeof node !== 'object' || Array.isArray(node)) return null;
  const obj = node as { sections?: unknown; strengths?: unknown; improvements?: unknown };
  const sections = (obj.sections ?? {}) as Partial<Record<EvalSectionKey, unknown>>;
  return {
    sections: {
      title: bool(sections.title),
      summary: bool(sections.summary),
      body: bool(sections.body),
      recommendations: bool(sections.recommendations)
    },
    strengths: str(obj.strengths).slice(0, CHECKLIST_TEXT_MAX),
    improvements: str(obj.improvements).slice(0, CHECKLIST_TEXT_MAX)
  };
}

/** آیا ارزیاب هیچ چیزی ثبت نکرده؟ (تا چک‌لیست خالی ذخیره نشود) */
export function isEvalChecklistEmpty(c: EvalChecklist): boolean {
  const s = c.sections;
  return !s.title && !s.summary && !s.body && !s.recommendations && !c.strengths.trim() && !c.improvements.trim();
}

/**
 * قانون «۱+۱» (هم‌قرارداد با EvaluationService.EnsureOnePlusOne در بکند):
 * انتشار ارزیابیِ نهایی با چک‌لیست، بدون حتی یک «نقطۀ درخشان» یا «پیشنهاد بهبود» مجاز نیست؛
 * ارزیابیِ بدون کلام، تأییدِ بی‌دلیل است. پیش‌نویس آزاد است.
 */
export function isOnePlusOneSatisfied(c: EvalChecklist): boolean {
  return !!c.strengths.trim() || !!c.improvements.trim();
}

/** به JSON سرویس؛ اگر خالی بود `null` تا ستون پُر از «{}» بی‌معنا نشود. */
export function serializeEvalChecklist(c: EvalChecklist): string | null {
  if (isEvalChecklistEmpty(c)) return null;
  return JSON.stringify({
    sections: {
      title: !!c.sections.title,
      summary: !!c.sections.summary,
      body: !!c.sections.body,
      recommendations: !!c.sections.recommendations
    },
    strengths: c.strengths.trim(),
    improvements: c.improvements.trim()
  });
}

export function evalChecklistProgress(c: EvalChecklist): { done: number; total: number } {
  return {
    done: EVAL_SECTIONS.filter((x) => c.sections[x.key]).length,
    total: EVAL_SECTIONS.length
  };
}

/**
 * پیشنهاد خودکار از سنجش ماشینی متن (قدم ۳): فقط تیک‌ها را پیش‌پر می‌کند؛
 * متن قوت/بهبود را نمی‌نویسد، چون آن حرفِ خودِ ارزیاب است.
 */
export function suggestSections(fields: ReportReviewInput): Record<EvalSectionKey, boolean> {
  const checks = reviewReport(fields);
  const map: Record<EvalSectionKey, boolean> = { title: false, summary: false, body: false, recommendations: false };
  EVAL_SECTIONS.forEach((x, i) => {
    map[x.key] = checks[i]?.ok ?? false;
  });
  return map;
}

/** یک خط خلاصه برای جدول «سابقۀ ارزیابی». */
export function describeEvalChecklist(raw: string | null | undefined): string {
  const c = parseEvalChecklist(raw);
  if (!c) return '';
  const { done, total } = evalChecklistProgress(c);
  const parts = [`بازبین ${toFaDigits(done)} از ${toFaDigits(total)} بخش`];
  if (c.strengths.trim()) parts.push(`قوت: ${c.strengths.trim()}`);
  if (c.improvements.trim()) parts.push(`بهبود: ${c.improvements.trim()}`);
  return parts.join(' • ');
}
