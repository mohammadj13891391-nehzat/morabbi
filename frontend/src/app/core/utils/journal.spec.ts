import { addJournalEntry, journalCount, readJournal } from './journal';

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
});
