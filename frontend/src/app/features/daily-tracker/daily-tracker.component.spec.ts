import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DailyTrackerComponent } from './daily-tracker.component';
import { AuthService } from '../../core/services/api.service';
import { DailyTracker, UpsertTrackerPayload } from '../../core/models/morabbi.models';

const emptyForm = {
  salat_fajr: false,
  salat_zuhr: false,
  salat_asr: false,
  salat_maghrib: false,
  salat_isha: false,
  dhikr_morning: false,
  dhikr_evening: false,
  quran: false,
  fasting: false,
  study: false
};

const tracker = (date: string, flags: Partial<UpsertTrackerPayload>): DailyTracker =>
  ({ date, ...emptyForm, ...flags }) as DailyTracker;

describe('DailyTrackerComponent', () => {
  let component: DailyTrackerComponent;
  let authSpy: jest.Mocked<Pick<AuthService, 'getTracker' | 'upsertTracker'>>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DailyTrackerComponent],
      providers: [
        {
          provide: AuthService,
          useValue: {
            getTracker: jest.fn(),
            upsertTracker: jest.fn()
          }
        }
      ]
    }).compileComponents();

    component = TestBed.createComponent(DailyTrackerComponent).componentInstance;
    authSpy = TestBed.inject(AuthService) as jest.Mocked<Pick<AuthService, 'getTracker' | 'upsertTracker'>>;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should compute score as count of true flags', () => {
    expect(component.score(tracker('2026-01-01', { salat_fajr: true, salat_zuhr: true, salat_asr: false }))).toBe(2);
    expect(component.score(tracker('2026-01-01', {}))).toBe(0);
    const all = tracker('2026-01-01', {
      salat_fajr: true,
      salat_zuhr: true,
      salat_asr: true,
      salat_maghrib: true,
      salat_isha: true,
      dhikr_morning: true,
      dhikr_evening: true,
      quran: true,
      fasting: true,
      study: true
    });
    expect(component.score(all)).toBe(10);
  });

  it('should fill form from history when date matches', () => {
    authSpy.getTracker.mockReturnValue(
      of([
        tracker('2026-01-01', { salat_fajr: true, quran: true }),
        tracker('2026-01-02', { salat_zuhr: true })
      ]) as never
    );
    component.ngOnInit();
    expect(component.history().length).toBe(2);
    component.date = '2026-01-01';
    component.loadDay();
    expect(component.form.salat_fajr).toBe(true);
    expect(component.form.quran).toBe(true);
    expect(component.form.salat_zuhr).toBe(false);
  });

  it('should reset form to false when date not in history', () => {
    authSpy.getTracker.mockReturnValue(of([tracker('2026-01-01', { salat_fajr: true })]) as never);
    component.ngOnInit();
    component.date = '2026-01-09';
    component.loadDay();
    expect(component.form.salat_fajr).toBe(false);
    expect(component.form.date).toBe('2026-01-09');
  });

  it('should save and set info on success', () => {
    authSpy.getTracker.mockReturnValue(of([]) as never);
    authSpy.upsertTracker.mockReturnValue(of(null) as never);
    component.ngOnInit();
    component.form.salat_fajr = true;
    component.save();
    expect(authSpy.upsertTracker).toHaveBeenCalled();
    expect(component.info()).toBe('فعالیت‌های روزانه با موفقیت ثبت شد.');
    expect(component.busy()).toBe(false);
  });
});
