import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/api.service';
import { DailyTracker, UpsertTrackerPayload } from '../../core/models/morabbi.models';
import {
  formatJalali,
  fromJalali,
  isoFromJalali,
  JALALI_MONTHS,
  jalaliFromIso,
  jalaliMonthLength,
  jalaliWeekday,
  localTodayIso,
  toFaDigits,
  toJalali
} from '../../core/utils/jalali';
import { HelpTipComponent } from '../../shared/help-tip.component';

type BoolKey = Exclude<keyof UpsertTrackerPayload, 'date'>;

const ITEMS: Array<{ key: BoolKey; label: string }> = [
  { key: 'salat_fajr', label: 'نماز صبح' },
  { key: 'salat_zuhr', label: 'نماز ظهر' },
  { key: 'salat_asr', label: 'نماز عصر' },
  { key: 'salat_maghrib', label: 'نماز مغرب' },
  { key: 'salat_isha', label: 'نماز عشا' },
  { key: 'dhikr_morning', label: 'اذکار صبح' },
  { key: 'dhikr_evening', label: 'اذکار شب' },
  { key: 'quran', label: 'تلاوت قرآن' },
  { key: 'fasting', label: 'روزه' },
  { key: 'study', label: 'مطالعه' }
];

@Component({
  selector: 'app-daily-tracker',
  imports: [CommonModule, FormsModule, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">ردیاب روزانه</h1>
      <div class="toolbar jalali-picker">
        <select class="jd-select" [ngModel]="jd" (ngModelChange)="setJalaliDay($event)" aria-label="روز">
          <option *ngFor="let d of dayOptions()" [ngValue]="d">{{ toFa(d) }}</option>
        </select>
        <app-help-tip text="روزِ ماه را انتخاب کنید تا ردیاب همان روز را ببینید و در صورت نیاز اصلاحش کنید." />
        <select class="jm-select" [ngModel]="jm" (ngModelChange)="setJalaliMonth($event)" aria-label="ماه">
          <option *ngFor="let m of months; let i = index" [ngValue]="i + 1">{{ m }}</option>
        </select>
        <app-help-tip text="ماه شمسی مورد نظر را انتخاب کنید؛ فهرست روزها خودکار به تعداد روزهای همان ماه تنظیم می‌شود." />
        <select class="jy-select" [ngModel]="jy" (ngModelChange)="setJalaliYear($event)" aria-label="سال">
          <option *ngFor="let y of yearOptions()" [ngValue]="y">{{ toFa(y) }}</option>
        </select>
        <app-help-tip text="سال شمسی را انتخاب کنید تا روزهای همان سال را مرور یا ثبت کنید." />
        <button type="button" class="btn btn-secondary btn-sm" (click)="goToday()">امروز</button>
        <app-help-tip text="شما را به ردیاب همین روز برمی‌گرداند؛ مفید وقتی روزهای قبل را نگاه می‌کردید و خواستید امروز را ثبت کنید." />
      </div>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <div class="card">
      <div class="tracker-head">
        <div>
          <h3 class="card-title" style="margin-bottom: 4px">ثبت روز {{ heading() }} <app-help-tip text="فعالیت‌های امروز را با تیک زدن یا کلیک روی هر کارت علامت بزنید؛ کارت تیک‌خورده پررنگ می‌شود و کادر «پیشرفت امروز» تعداد انجام‌شده‌ها را از ۱۰ نشان می‌دهد. اگر روز دیگری را از بالا انتخاب کرده باشید، همان روز را ویرایش می‌کنید." /></h3>
          <p class="hint" style="margin: 0">هر موردی که تازه تیک بخورد، یک امتیاز به شما تعلق می‌گیرد.</p>
        </div>
        <div class="score-box">
          <div class="score-num">{{ selectedCount() }} / {{ items().length }}</div>
          <div class="score-label">پیشرفت امروز</div>
        </div>
      </div>

      <div class="progress-track" aria-label="پیشرفت روزانه">
        <div class="progress-fill" [style.width.%]="progressPercent()"></div>
      </div>

      <div class="quick-actions">
        <button type="button" class="btn btn-secondary btn-sm" (click)="selectPrayers()">همه نمازها</button>
        <app-help-tip text="هر پنج نماز روزانه را یک‌جا تیک می‌زند؛ بقیهٔ موارد دست‌نخورده می‌مانند." />
        <button type="button" class="btn btn-secondary btn-sm" (click)="selectAll()">انتخاب همه</button>
        <app-help-tip text="هر ده مورد را تیک می‌زند — برای روزهایی که همهٔ برنامه انجام شده است." />
        <button type="button" class="btn btn-secondary btn-sm" (click)="clearAll()">پاک کردن</button>
        <app-help-tip text="همهٔ تیک‌های همین صفحه را برمی‌دارد؛ تا «ثبت فعالیت‌ها» را نزنید، روی سرور چیزی عوض نمی‌شود." />
      </div>

      <div class="tracker-grid">
        <label class="tracker-item" *ngFor="let it of items()" [class.checked]="form[it.key]">
          <input type="checkbox" [(ngModel)]="form[it.key]" [disabled]="busy()" />
          <span>{{ it.label }}</span>
        </label>
      </div>

      <div class="actions-row">
        <button class="btn" [disabled]="busy()" (click)="save()">
          {{ busy() ? 'در حال ثبت...' : 'ثبت فعالیت‌ها' }}
        </button>
        <app-help-tip text="تیک‌های این روز را روی سرور ذخیره می‌کند؛ اگر دوباره ثبت کنید، همان روز جایگزین می‌شود و نمره در تاریخچه به‌روز می‌گردد." />
        <span class="hint" *ngIf="selectedCount() === items().length">همه موارد امروز تکمیل شده است.</span>
      </div>
    </div>

    <div class="card" style="margin-top: 16px">
      <h3 class="card-title">تاریخچه (۱۴ روز اخیر) <app-help-tip text="کارنامۀ ۱۴ روز اخیر شما؛ در جدول، ✓ سبز یعنی آن فعالیت انجام شده و · خاکستری یعنی انجام نشده. ستون آخر، مجموع امتیاز همان روز از ۱۰ است." /></h3>
      <div class="empty" *ngIf="history().length === 0">رویدادی ثبت نشده است.</div>
      <div class="table-wrap" *ngIf="history().length > 0">
        <table class="lp-table">
          <thead>
            <tr>
              <th>تاریخ</th>
              <th *ngFor="let it of items()">{{ it.short }}</th>
              <th>نمره</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let d of history()">
              <td>{{ jalaliCell(d.date) }}</td>
              <td *ngFor="let it of items()">
                <span class="dot" [class.on]="d[it.key]">{{ d[it.key] ? '✓' : '·' }}</span>
              </td>
              <td>
                <strong>{{ score(d) }}</strong
                >/۱۰
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: `
    .tracker-head {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      align-items: flex-start;
      margin-bottom: 12px;
      flex-wrap: wrap;
    }
    .score-box {
      text-align: center;
      padding: 10px 14px;
      border: 1px solid var(--lp-border);
      border-radius: 10px;
      background: var(--lp-surface-2);
      min-width: 110px;
    }
    .score-num {
      font-size: 20px;
      font-weight: 700;
      color: var(--lp-primary);
    }
    .score-label {
      font-size: 12px;
      color: var(--lp-muted);
      margin-top: 4px;
    }
    .progress-track {
      width: 100%;
      height: 10px;
      background: var(--lp-surface-2);
      border-radius: 999px;
      overflow: hidden;
      margin-bottom: 12px;
    }
    .progress-fill {
      height: 100%;
      background: linear-gradient(90deg, #2f855a, #4aa37a);
      border-radius: 999px;
      transition: width 0.2s ease;
    }
    .quick-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }
    .btn-sm {
      padding: 6px 10px;
      font-size: 12px;
    }
    .tracker-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
      gap: 8px;
      margin-bottom: 14px;
    }
    .tracker-item {
      display: flex;
      align-items: center;
      gap: 8px;
      border: 1px solid var(--lp-border);
      border-radius: 8px;
      padding: 10px 12px;
      margin-bottom: 0;
      cursor: pointer;
      background: var(--lp-surface);
      transition: all 0.15s ease;
    }
    .tracker-item.checked {
      border-color: var(--lp-primary);
      background: var(--lp-surface-2);
    }
    .tracker-item:hover {
      border-color: #9fbdb0;
    }
    .tracker-item input {
      width: auto;
    }
    .actions-row {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .hint {
      font-size: 12px;
      color: var(--lp-muted);
    }
    .table-wrap {
      overflow-x: auto;
    }
    .jalali-picker {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .jalali-picker select {
      width: auto;
      min-width: 84px;
      padding: 8px 10px;
    }
    .jalali-picker .jy-select {
      min-width: 92px;
    }
    .dot {
      color: #cbd5d0;
      text-align: center;
      display: inline-block;
      min-width: 16px;
    }
    .dot.on {
      color: var(--lp-success);
      font-weight: 700;
    }
  `
})
export class DailyTrackerComponent implements OnInit {
  readonly auth = inject(AuthService);

  readonly items = signal(ITEMS.map((it) => ({ ...it, short: it.label.slice(0, 4) })));
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly history = signal<DailyTracker[]>([]);

  date = localTodayIso();
  readonly months = JALALI_MONTHS;
  jy = 0;
  jm = 0;
  jd = 0;
  form: UpsertTrackerPayload = {
    date: null,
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

  ngOnInit(): void {
    this.syncJalali();
    this.loadHistory();
  }

  /** گزینه‌های روز (۱..آخرین روز ماه جلالی فعلی). */
  dayOptions(): number[] {
    return Array.from({ length: jalaliMonthLength(this.jy, this.jm) }, (_, i) => i + 1);
  }

  yearOptions(): number[] {
    const base = toJalali(new Date()).jy;
    return Array.from({ length: 8 }, (_, i) => base - 6 + i);
  }

  toFa(value: number): string {
    return toFaDigits(value);
  }

  /** «پنج‌شنبه ۲۷ آذر ۱۴۰۵» */
  heading(): string {
    return `${jalaliWeekday(fromJalali({ jy: this.jy, jm: this.jm, jd: this.jd }))} ${formatJalali({
      jy: this.jy,
      jm: this.jm,
      jd: this.jd
    })}`;
  }

  /** ستون تاریخ تاریخچه — شمسی؛ رشته غیرقابل‌تجزیه → همان متن اصلی. */
  jalaliCell(iso: string): string {
    const j = jalaliFromIso(iso);
    return j ? formatJalali(j) : iso;
  }

  setJalaliDay(day: number): void {
    this.jd = day;
    this.applyJalali();
  }

  setJalaliMonth(month: number): void {
    this.jm = month;
    this.jd = Math.min(this.jd, jalaliMonthLength(this.jy, this.jm));
    this.applyJalali();
  }

  setJalaliYear(year: number): void {
    this.jy = year;
    this.jd = Math.min(this.jd, jalaliMonthLength(this.jy, this.jm));
    this.applyJalali();
  }

  goToday(): void {
    this.date = localTodayIso();
    this.syncJalali();
    this.loadDay();
  }

  /** شمسی انتخاب‌شده ← ISO میلادی برای بکند. */
  private applyJalali(): void {
    this.date = isoFromJalali({ jy: this.jy, jm: this.jm, jd: this.jd });
    this.loadDay();
  }

  /** ISO فعلی ← فیلدهای شمسی (سنکرون‌سازی یک‌طرفه state). */
  private syncJalali(): void {
    const j = jalaliFromIso(this.date) ?? toJalali(new Date());
    this.jy = j.jy;
    this.jm = j.jm;
    this.jd = j.jd;
  }

  loadHistory(): void {
    this.auth.getTracker(14).subscribe({
      next: (list) => {
        this.history.set(list);
        this.loadDay();
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'خطا در دریافت ردیاب');
        this.loadDay();
      }
    });
  }

  loadDay(): void {
    const day = this.history().find((d) => d.date === this.date);
    if (day) {
      this.form = {
        date: day.date,
        salat_fajr: day.salat_fajr,
        salat_zuhr: day.salat_zuhr,
        salat_asr: day.salat_asr,
        salat_maghrib: day.salat_maghrib,
        salat_isha: day.salat_isha,
        dhikr_morning: day.dhikr_morning,
        dhikr_evening: day.dhikr_evening,
        quran: day.quran,
        fasting: day.fasting,
        study: day.study
      };
    } else {
      this.form = {
        date: this.date,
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
    }
  }

  save(): void {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    this.auth.upsertTracker({ ...this.form, date: this.date }).subscribe({
      next: (saved) => {
        this.busy.set(false);
        this.info.set('فعالیت‌های روزانه با موفقیت ثبت شد.');
        this.applyTracker(saved);
        this.loadHistory();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(err?.error?.message ?? 'خطا در ثبت ردیاب روزانه');
      }
    });
  }

  score(d: DailyTracker): number {
    return ITEMS.reduce((sum, it) => sum + (d[it.key] ? 1 : 0), 0);
  }

  selectedCount(): number {
    return ITEMS.reduce((sum, it) => sum + (this.form[it.key] ? 1 : 0), 0);
  }

  progressPercent(): number {
    return Math.round((this.selectedCount() / ITEMS.length) * 100);
  }

  selectPrayers(): void {
    this.form = {
      ...this.form,
      salat_fajr: true,
      salat_zuhr: true,
      salat_asr: true,
      salat_maghrib: true,
      salat_isha: true
    };
  }

  selectAll(): void {
    const next = { ...this.form };
    for (const it of ITEMS) {
      next[it.key] = true;
    }
    this.form = next;
  }

  clearAll(): void {
    const next = { ...this.form };
    for (const it of ITEMS) {
      next[it.key] = false;
    }
    this.form = next;
  }

  private applyTracker(day: DailyTracker): void {
    this.form = {
      date: day.date,
      salat_fajr: day.salat_fajr,
      salat_zuhr: day.salat_zuhr,
      salat_asr: day.salat_asr,
      salat_maghrib: day.salat_maghrib,
      salat_isha: day.salat_isha,
      dhikr_morning: day.dhikr_morning,
      dhikr_evening: day.dhikr_evening,
      quran: day.quran,
      fasting: day.fasting,
      study: day.study
    };
  }
}
