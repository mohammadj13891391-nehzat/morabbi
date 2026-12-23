import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { of, Subject } from 'rxjs';
import { HadithsComponent } from './hadiths.component';
import { AuthService } from '../../core/services/api.service';
import { MorabbiHadith } from '../../core/models/morabbi.models';

const hadith = (id: number, source: string, textAr: string): MorabbiHadith =>
  ({
    id,
    source,
    narrator: null,
    textAr,
    textFa: null,
    topic: null,
    createdAt: '2026-01-01T00:00:00Z'
  }) as MorabbiHadith;

describe('HadithsComponent', () => {
  let fixture: ComponentFixture<HadithsComponent>;
  let component: HadithsComponent;
  let authSpy: jest.Mocked<Pick<AuthService, 'getHadiths' | 'searchHadiths' | 'getHadith'>>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterModule.forRoot([]), HadithsComponent],
      providers: [
        {
          provide: AuthService,
          useValue: {
            isAdminManager: jest.fn().mockReturnValue(true),
            getHadiths: jest.fn(),
            searchHadiths: jest.fn(),
            getHadith: jest.fn(),
            deleteHadith: jest.fn()
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(HadithsComponent);
    component = fixture.componentInstance;
    authSpy = TestBed.inject(AuthService) as jest.Mocked<
      Pick<AuthService, 'getHadiths' | 'searchHadiths' | 'getHadith'>
    >;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load hadiths on init', () => {
    authSpy.getHadiths.mockReturnValue(of([hadith(1, 'الکافی', 'متن ۱'), hadith(2, 'نهج‌البلاغه', 'متن ۲')]) as never);
    component.ngOnInit();
    expect(component.results().length).toBe(2);
  });

  it('should filter displayed by source', () => {
    authSpy.getHadiths.mockReturnValue(
      of([hadith(1, 'الکافی', 'a'), hadith(2, 'نهج‌البلاغه', 'b'), hadith(3, 'الکافی', 'c')]) as never
    );
    component.ngOnInit();
    component.sourceFilter = 'الکافی';
    expect(component.displayed().length).toBe(2);
    expect(component.displayed().every((h) => h.source === 'الکافی')).toBe(true);
  });

  it('should show unique sorted sources', () => {
    authSpy.getHadiths.mockReturnValue(
      of([hadith(1, 'الکافی', 'a'), hadith(2, 'نهج‌البلاغه', 'b'), hadith(3, 'الکافی', 'c')]) as never
    );
    component.ngOnInit();
    expect(component.sources()).toEqual(['الکافی', 'نهج‌البلاغه']);
  });

  it('should debounce and search hadiths', fakeAsync(() => {
    authSpy.getHadiths.mockReturnValue(of([]) as never);
    authSpy.searchHadiths.mockReturnValue(of({ results: [hadith(9, 'غُرَر', 'متن یافته')], count: 1 }) as never);
    component.ngOnInit();
    component.search = 'یافته';
    component.onSearch();
    tick(650);
    expect(authSpy.searchHadiths).toHaveBeenCalledWith('یافته', false);
    expect(component.results().length).toBe(1);
    expect(component.searching()).toBe(false);
  }));

  it('should pass deep flag to search', fakeAsync(() => {
    authSpy.getHadiths.mockReturnValue(of([]) as never);
    authSpy.searchHadiths.mockReturnValue(of({ results: [], count: 0 }) as never);
    component.ngOnInit();
    component.search = 'عمیق';
    component.deep = true;
    component.onSearch();
    tick(650);
    expect(authSpy.searchHadiths).toHaveBeenCalledWith('عمیق', true);
  }));

  // بازخورد #19: کیبورد موبایل نباید بسته شود و کلیدِ آخر باید جستجو شود
  it('keeps the search input usable while searching and searches the last query', fakeAsync(() => {
    authSpy.getHadiths.mockReturnValue(of([]) as never);
    const first = new Subject<unknown>();
    authSpy.searchHadiths
      .mockImplementationOnce(() => first as never)
      .mockReturnValue(of({ results: [], count: 0 }) as never);
    component.ngOnInit();

    component.search = 'صبر';
    component.onSearch();
    tick(650); // جستجوی اول در جریان می‌ماند
    expect(authSpy.searchHadiths).toHaveBeenCalledTimes(1);
    expect(component.searching()).toBe(true);

    fixture.detectChanges();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input[type=search]');
    expect(input).toBeTruthy();
    expect(input.disabled).toBe(false); // مهم‌تر: input غیرفعال نمی‌شود (کیبورد بسته نمی‌شود)
    expect(input.readOnly).toBe(true); // فقط فقط‌خواندنی

    input.focus();
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setValue.call(input, 'صبر و شکیبایی');
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(document.activeElement).toBe(input); // فوکوس حفظ می‌شود
    expect(authSpy.searchHadiths).toHaveBeenCalledTimes(1); // کلید وسط جستجو فوراً درخواست نمی‌زند

    first.next({ results: [], count: 0 });
    first.complete();
    tick(400);
    expect(authSpy.searchHadiths).toHaveBeenCalledTimes(2);
    expect(component.searching()).toBe(false);
  }));

  it('should toggle full text', () => {
    authSpy.getHadiths.mockReturnValue(of([hadith(1, 'الکافی', 'کوتاه')]) as never);
    component.ngOnInit();
    const h = component.results()[0];
    authSpy.getHadith.mockReturnValue(of({ ...h, textAr: 'متن کامل بلند' }) as never);
    component.toggleFull(h);
    expect(component.fullText()[h.id]).toBeTruthy();
    expect(component.fullText()[h.id]!.textAr).toBe('متن کامل بلند');
    component.toggleFull(h);
    expect(component.fullText()[h.id]).toBeFalsy();
  });
});
