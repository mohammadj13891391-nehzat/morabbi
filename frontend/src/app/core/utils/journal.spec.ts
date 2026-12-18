import { addJournalEntry, journalAnniversaries, journalCount, latestJournalFor, readJournal } from './journal';

describe('journal (دفتر بازاندیشی)', () => {
  beforeEach(() => localStorage.clear());

  it('ورودی تازه را اول لیست می‌گذارد و می‌خواند', () => {
    addJournalEntry({ kind: 'report', title: 'هفتهٔ اول', good: 'ا', better: 'ب', next: 'پ' });
    addJournalEntry({ kind: 'plan', title: 'طرح ۲', good: 'خ', better: 'د', next: 'ذ' });
    const list = readJournal();
    expect(list).toHaveLength(2);
    expect(list[0].title).toBe('طرح ۲');
    expect(list[0].at).toBeTruthy();
  });

  it('آمار را درست می‌دهد و دادهٔ خراب را نادیده می‌گیرد', () => {
    expect(journalCount()).toBe(0);
    localStorage.setItem('morabbi.journal_v1', '{not json');
    expect(readJournal()).toEqual([]);
    expect(journalCount()).toBe(0);
  });

  it('آخرین بازاندیشیِ همان نوع را می‌دهد (برای سکان دورۀ بعد)', () => {
    // دادهٔ قطعی با زمان‌های معلوم (بدون وابستگی به میلی‌ثانیهٔ اجرا)
    localStorage.setItem(
      'morabbi.journal_v1',
      JSON.stringify([
        { at: '2026-06-01T10:00:00Z', kind: 'report', title: 'ر۲', good: 'چ', better: 'ح', next: 'خ' },
        { at: '2026-05-24T10:00:00Z', kind: 'plan', title: 'ط۱', good: 'ت', better: 'ث', next: 'گ' },
        { at: '2026-05-23T10:00:00Z', kind: 'report', title: 'ر۱', good: 'ا', better: 'ب', next: 'پ۱' }
      ])
    );
    expect(latestJournalFor('report')?.title).toBe('ر۲');
    expect(latestJournalFor('plan')?.title).toBe('ط۱');
    // با before، ورودی‌های پس از آن لحظه کنار می‌روند (هفتۀ قبل، نه همین لحظه)
    expect(latestJournalFor('report', '2026-05-25T00:00:00Z')?.title).toBe('ر۱');
    expect(latestJournalFor('plan', '2026-05-01T00:00:00Z')).toBeNull();
  });

  it('یک سال (و شش سال) قبل، امروز را پیدا می‌کند', () => {
    const now = new Date('2026-06-10T12:00:00Z');
    localStorage.setItem(
      'morabbi.journal_v1',
      JSON.stringify([
        { at: '2025-06-09T09:00:00Z', kind: 'report', title: 'پارسال', good: 'ا', better: 'ب', next: 'پ' },
        { at: '2020-06-12T09:00:00Z', kind: 'plan', title: 'شش‌سال‌پیش', good: 'ت', better: 'ث', next: 'گ' },
        { at: '2026-06-09T09:00:00Z', kind: 'report', title: 'دیروز', good: 'چ', better: 'ح', next: 'خ' },
        { at: 'خرab', kind: 'report', title: 'خراب', good: '', better: '', next: '' }
      ])
    );
    const titles = journalAnniversaries(now).map((h) => h.title);
    expect(titles).toContain('پارسال');
    expect(titles).toContain('شش‌سال‌پیش');
    expect(titles).toHaveLength(2);
    // پنجرۀ ۴ روزه: ۲۰ روز فاصله، برای هیچ سال هدفی، نزدیک نیست
    expect(journalAnniversaries(new Date('2026-06-28T12:00:00Z'))).toEqual([]);
  });
});
