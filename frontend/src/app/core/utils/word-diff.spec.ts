import { diffWords } from './word-diff';

describe('diffWords', () => {
  it('identical texts produce a single same piece', () => {
    expect(diffWords('سلام دنیا', 'سلام دنیا')).toEqual([{ text: 'سلام دنیا', type: 'same' }]);
  });

  it('empty before → all added', () => {
    expect(diffWords('', 'متن جدید')).toEqual([{ text: 'متن جدید', type: 'added' }]);
  });

  it('empty after → all removed', () => {
    expect(diffWords('متن کهن', '')).toEqual([{ text: 'متن کهن', type: 'removed' }]);
  });

  it('both empty → empty array', () => {
    expect(diffWords('', '')).toEqual([]);
  });

  it('detects replaced word', () => {
    const d = diffWords('گزارش امروز خوب بود', 'گزارش امروز عالی بود');
    expect(d).toEqual([
      { text: 'گزارش امروز ', type: 'same' },
      { text: 'خوب', type: 'removed' },
      { text: 'عالی', type: 'added' },
      { text: ' بود', type: 'same' }
    ]);
  });

  it('detects appended sentence', () => {
    const d = diffWords('فصل اول', 'فصل اول و فصل دوم');
    expect(d).toEqual([
      { text: 'فصل اول', type: 'same' },
      { text: ' و فصل دوم', type: 'added' }
    ]);
  });

  it('detects removed sentence', () => {
    const d = diffWords('فصل اول و فصل دوم', 'فصل اول');
    expect(d).toEqual([
      { text: 'فصل اول', type: 'same' },
      { text: ' و فصل دوم', type: 'removed' }
    ]);
  });

  it('keeps word order stable for reorder', () => {
    const d = diffWords('ا ب', 'ب ا');
    const types = d.map((p) => p.type);
    expect(types).toContain('removed');
    expect(types).toContain('added');
    // all removed+added words cover the original set
    const removed = d.filter((p) => p.type === 'removed').map((p) => p.text).join(' ');
    const added = d.filter((p) => p.type === 'added').map((p) => p.text).join(' ');
    expect(removed).toContain('ا');
    expect(added).toContain('ا');
  });
});