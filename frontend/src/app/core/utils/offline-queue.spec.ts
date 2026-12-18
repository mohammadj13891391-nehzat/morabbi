import {
  bumpTries,
  dequeueSubmission,
  enqueueSubmission,
  queueCount,
  readQueue
} from './offline-queue';

describe('offline queue (صف ارسال آفلاین)', () => {
  beforeEach(() => localStorage.clear());

  it('ثبت و خواندن و شمارش؛ تازه‌ترین آخر صفِ ارسال ( FIFO نمی‌شود — اول‌ها اول)', () => {
    const a = enqueueSubmission('report', { subject: 'اولی' }, 'گزارش اول');
    const b = enqueueSubmission('plan', { title: 'دومی' }, 'طرح دوم');
    const list = readQueue();
    expect(queueCount()).toBe(2);
    expect(list.map((q) => q.id)).toEqual([b.id, a.id]); // unshift — برای flush ترتیب اهمیتی ندارد، ولی پایدار است
    expect(a.title).toBe('گزارش اول');
    expect(a.tries).toBe(0);
    dequeueSubmission(a.id);
    expect(queueCount()).toBe(1);
    expect(readQueue()[0].kind).toBe('plan');
  });

  it('بعنوان خالی برای طرح/گزارش، برچسب پیش‌فرض می‌گیرد', () => {
    const q = enqueueSubmission('report', {}, '   ');
    expect(q.title).toBe('گزارش');
    expect(enqueueSubmission('plan', {}, '').title).toBe('طرح درس');
  });

  it('پس از ۵ تلاش ناموفق، مورد از صف بیرون می‌رود', () => {
    const q = enqueueSubmission('report', { subject: 'خراب' }, 'گزارش');
    for (let i = 0; i < 4; i++) {
      expect(bumpTries(q.id).retried).toBe(true);
    }
    expect(queueCount()).toBe(1);
    expect(bumpTries(q.id).givenUp).toBe(true);
    expect(queueCount()).toBe(0);
    // مورد ناموجود = همان givenUp، بدون خطا
    expect(bumpTries('nope').givenUp).toBe(true);
  });

  it('دادۀ خراب صف را نمی‌شکند', () => {
    localStorage.setItem('morabbi.offline_queue_v1', '[{broken');
    expect(readQueue()).toEqual([]);
    expect(queueCount()).toBe(0);
    expect(() => enqueueSubmission('report', { x: 1 }, 'یکی')).not.toThrow();
    expect(queueCount()).toBe(1);
  });
});
