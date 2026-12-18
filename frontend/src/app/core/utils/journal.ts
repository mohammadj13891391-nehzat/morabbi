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
