import { DEFAULT_REPORT_PATTERN, DEFAULT_REPORT_STYLE } from './labels';

/**
 * گنجینۀ گزارش‌ها (فقط مدیران): وقتی مدیر گزارشی را «الگو» می‌کند و کسی ساختارش را
 * برمی‌دارد، فقط «استخوان‌بندی» منتقل می‌شود — بازۀ زمانی، الگو، سبک و رویکرد.
 * متن گزارش هرگز کپی نمی‌شود: در بدنه و یادداشت‌های تربیتی، نام متربی هست.
 */
export interface ReportStructureSeed {
  planType: string;
  reportPattern: string;
  reportStyle: string;
  approach: string | null;
}

/** کلید sessionStorage — قرینۀ «morabbi.plan.modelSeed» در گنجینۀ طرح‌ها. */
export const REPORT_MODEL_SEED_KEY = 'morabbi.report.modelSeed';

type StructureSource = Partial<
  Record<'planType' | 'reportPattern' | 'reportStyle' | 'approach', string | null | undefined>
>;

/** کتاب: الگو/سبکِ خالی مجاز نیست — پیش‌فرضِ همان فهرست بسته نشینانده می‌شود. */
export function structureSeedFrom(r: StructureSource): ReportStructureSeed {
  return {
    planType: r.planType?.trim() || 'daily',
    reportPattern: r.reportPattern?.trim() || DEFAULT_REPORT_PATTERN,
    reportStyle: r.reportStyle?.trim() || DEFAULT_REPORT_STYLE,
    approach: r.approach?.trim() || null
  };
}

/** seed را می‌خواند و مصرف می‌کند (یک‌بارمصرف، تا با رفرش دوباره اعمال نشود). */
export function takeStructureSeed(): ReportStructureSeed | null {
  try {
    const raw = sessionStorage.getItem(REPORT_MODEL_SEED_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(REPORT_MODEL_SEED_KEY);
    return structureSeedFrom(JSON.parse(raw) as StructureSource);
  } catch {
    return null;
  }
}

export function putStructureSeed(r: StructureSource): void {
  try {
    sessionStorage.setItem(REPORT_MODEL_SEED_KEY, JSON.stringify(structureSeedFrom(r)));
  } catch {
    // حافظۀ پنهان مسدود باشد، الگو-برداری فقط از دست می‌رود؛ خطایی نمی‌دهیم.
  }
}

/**
 * فقط چهار خانۀ ساختاری را جایگزین می‌کند و بقیۀ فرم (متن‌ها) را دست نمی‌زند.
 * مقدارهای ناشناخته یا خالی نادیده می‌شوند تا فرم خراب نشود.
 */
export function applyStructureSeed<T extends object>(
  form: T,
  seed: ReportStructureSeed
): { form: T; applied: string[] } {
  const out = { ...form };
  const applied: string[] = [];
  const map: Record<keyof ReportStructureSeed, string> = {
    planType: 'نوع طرح',
    reportPattern: 'الگوی گزارش',
    reportStyle: 'سبک گزارش',
    approach: 'رویکرد'
  };
  for (const key of Object.keys(map) as (keyof ReportStructureSeed)[]) {
    const value = seed[key];
    if (typeof value !== 'string' || !value.trim()) continue;
    (out as Record<string, unknown>)[key] = value;
    applied.push(map[key]);
  }
  return { form: out, applied };
}
