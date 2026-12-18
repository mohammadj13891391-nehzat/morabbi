/**
 * دفتر بازاندیشی (آیین ۳ خطیِ پایانِ کار) — محلی در localStorage.
 * فلسفه: مغز کاری را که «جمع» شود بهتر تمام‌شده می‌بیند؛ سه خطِ صادقانه،
 * هم رضایتِ پایان می‌سازد هم خامِ گزارش/طرح بعدی.
 * قابل انتقال: داده خالص، بدون Angular.
 */

export interface JournalEntry {
  /** ISO لحظۀ ثبت */
  at: string;
  kind: 'report' | 'plan';
  title: string;
  good: string;
  better: string;
  next: string;
}

const KEY = 'morabbi.journal_v1';
const MAX_ENTRIES = 200;

export function addJournalEntry(entry: Omit<JournalEntry, 'at'>): JournalEntry[] {
  const list = readJournal();
  list.unshift({ ...entry, at: new Date().toISOString() });
  const trimmed = list.slice(0, MAX_ENTRIES);
  try {
    localStorage.setItem(KEY, JSON.stringify(trimmed));
  } catch {
    // فضا پر بود: با نصف لیست دوباره تلاش می‌کنیم
    try {
      localStorage.setItem(KEY, JSON.stringify(trimmed.slice(0, MAX_ENTRIES / 2)));
    } catch {
      // نادیده
    }
  }
  return trimmed;
}

export function readJournal(): JournalEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const v = JSON.parse(raw);
    return Array.isArray(v) ? (v as JournalEntry[]) : [];
  } catch {
    return [];
  }
}

/** چند بار این مربی پس از ثبت، بازاندیشی نوشته است. */
export function journalCount(): number {
  return readJournal().length;
}

/** آخرین بازاندیشیِ همان نوع (برای «هفتۀ قبل نوشتی…» — سکانِ دورۀ بعد). */
export function latestJournalFor(kind: JournalEntry['kind'], before?: string): JournalEntry | null {
  const list = readJournal().filter(
    (j) => j.kind === kind && (!before || j.at < before)
  );
  return list.length ? list[0] : null;
}

/**
 * بازاندیشی‌های حول‌وحوشِ همین روز در سال‌های گذشته — «یک سال قبل، امروز».
 * دیدنِ ریشه، معنا می‌سازد: آدم کارِ یک‌سالهٔ خودش را به یاد می‌آورد.
 */
export function journalAnniversaries(now: Date = new Date(), windowDays = 4): JournalEntry[] {
  const hits: JournalEntry[] = [];
  for (const j of readJournal()) {
    const d = new Date(j.at);
    if (isNaN(d.getTime())) continue;
    for (let back = 1; back <= 6; back++) {
      const target = new Date(now.getFullYear() - back, now.getMonth(), now.getDate());
      if (Math.abs(target.getTime() - d.getTime()) <= windowDays * 86_400_000) {
        hits.push(j);
        break;
      }
    }
  }
  return hits;
}
