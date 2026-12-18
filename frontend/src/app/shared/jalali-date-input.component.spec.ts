import { TestBed } from '@angular/core/testing';
import { JalaliDateInputComponent } from './jalali-date-input.component';
import { jalaliFromIso, localTodayIso } from '../core/utils/jalali';

describe('JalaliDateInputComponent', () => {
  const make = () => {
    TestBed.configureTestingModule({ imports: [JalaliDateInputComponent] });
    const fixture = TestBed.createComponent(JalaliDateInputComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  it('با ساخت، روی امروز تنظیم می‌شود و ISO می‌دهد', () => {
    const c = make();
    // ⚠️ باید همان «امروزِ محلی» باشد: toISOString نزدیک نیمه‌شب تهران یک روز عقب‌تر می‌دهد
    const today = jalaliFromIso(localTodayIso())!;
    expect(c.jy()).toBe(today.jy);
    expect(c.jm()).toBe(today.jm);
    expect(c.jd()).toBe(today.jd);
    expect(c.preview()).toContain('(امروز)');
  });

  it('با تغییر ماه، روز بیش از حد مجاز اصلاح و ISO ارسال می‌شود', () => {
    const c = make();
    c.setDay(31);
    const events: string[] = [];
    c.isoChange.subscribe((v) => events.push(v));
    c.setMonth(12); // اسفند: ۲۹ یا ۳۰ روز
    expect(c.jd()).toBeLessThanOrEqual(30);
    expect(events.at(-1)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('ورودی iso را می‌خواند و سلکت‌ها را هم‌راستا می‌کند', () => {
    const c = make();
    c.iso = '2024-03-20'; // ۱ فروردین ۱۴۰۳
    expect(c.jy()).toBe(1403);
    expect(c.jm()).toBe(1);
    expect(c.jd()).toBe(1);
  });
});
