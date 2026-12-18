/**
 * صف ارسال آفلاین (بازخورد #۷ — «اینترنت نبود، زحمتم برود؟!»):
 * ثبتِ مربی هرگز نباید با قطعی اینترنت گم شود؛ payload در localStorage می‌ماند
 * و به‌محض اتصال، سرویس آن را ارسال می‌کند. داده خالص، بدون Angular.
 */

export interface QueuedSubmission {
  id: string;
  kind: 'report' | 'plan';
  payload: Record<string, unknown>;
  /** برچسب کوتاه برای نمایش در رابط */
  title: string;
  at: string;
  tries: number;
}

const KEY = 'morabbi.offline_queue_v1';
const MAX_ITEMS = 30;
/** پس از این تلاش‌ها (اعتبارسنجی رد شده؟) رهایش کن تا صف مدام پس نزند. */
const MAX_TRIES = 5;

export function readQueue(): QueuedSubmission[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const v = JSON.parse(raw);
    return Array.isArray(v) ? (v as QueuedSubmission[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(list: QueuedSubmission[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX_ITEMS)));
  } catch {
    // فضا پر: قدیمی‌ترین‌ها را می‌ریزیم
    try {
      localStorage.setItem(KEY, JSON.stringify(list.slice(0, 5)));
    } catch {
      // نادیده
    }
  }
}

export function queueCount(): number {
  return readQueue().length;
}

export function enqueueSubmission(
  kind: QueuedSubmission['kind'],
  payload: Record<string, unknown>,
  title: string
): QueuedSubmission {
  const item: QueuedSubmission = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    kind,
    payload,
    title: title.trim() || (kind === 'report' ? 'گزارش' : 'طرح درس'),
    at: new Date().toISOString(),
    tries: 0
  };
  writeQueue([item, ...readQueue()]);
  return item;
}

export function dequeueSubmission(id: string): void {
  writeQueue(readQueue().filter((q) => q.id !== id));
}

/** یک تلاش بیشتر؛ اگر از حد گذشت، حذف می‌شود (برگشت به دست کاربر با پیام سرویس). */
export function bumpTries(id: string): { retried: boolean; givenUp: boolean } {
  const list = readQueue();
  const item = list.find((q) => q.id === id);
  if (!item) return { retried: false, givenUp: true };
  item.tries += 1;
  if (item.tries >= MAX_TRIES) {
    dequeueSubmission(id);
    return { retried: false, givenUp: true };
  }
  writeQueue(list);
  return { retried: true, givenUp: false };
}
