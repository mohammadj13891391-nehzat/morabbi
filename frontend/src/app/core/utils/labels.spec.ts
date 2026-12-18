import { parseJsonList } from './labels';

describe('parseJsonList', () => {
  it('lists stored as JSON array', () => {
    expect(parseJsonList('["تعریف توکل","نمونه‌ها"]')).toEqual(['تعریف توکل', 'نمونه‌ها']);
  });

  it('empty or null values render as nothing', () => {
    expect(parseJsonList(null)).toEqual([]);
    expect(parseJsonList('')).toEqual([]);
    expect(parseJsonList('[]')).toEqual([]);
    expect(parseJsonList('   ')).toEqual([]);
  });

  it('legacy free text is no longer hidden', () => {
    expect(parseJsonList('تعریف توکل، تفکیک از بی‌تکلیفی')).toEqual([
      'تعریف توکل',
      'تفکیک از بی‌تکلیفی'
    ]);
    expect(parseJsonList('توکل یعنی گره کف را بستن')).toEqual(['توکل یعنی گره کف را بستن']);
  });

  it('broken array text is recovered', () => {
    expect(parseJsonList('["a","b"')).toEqual(['a', 'b']);
  });

  it('drops blank items and non-string entries', () => {
    expect(parseJsonList('[" a ","", 2]')).toEqual(['a', '2']);
  });

  it('objects and numbers are not lists', () => {
    expect(parseJsonList('{"a":1}')).toEqual([]);
    expect(parseJsonList('123')).toEqual([]);
  });
});
