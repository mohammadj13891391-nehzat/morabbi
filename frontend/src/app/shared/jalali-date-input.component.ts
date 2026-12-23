import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  JALALI_MONTHS,
  fromJalali,
  isoFromJalali,
  jalaliFromIso,
  jalaliMonthLength,
  jalaliWeekday,
  localTodayIso,
  toFaDigits,
  toJalali
} from '../core/utils/jalali';

/**
 * ورودی تاریخ جلالی (بازخورد #۸ / یکدست‌سازی تقویم).
 * ارزش بیرونی همان رشتهٔ ISO میلادی «yyyy-MM-dd» است — دقیقاً مثل <input type="date">،
 * ولی مربی با همان سه‌کادر شمسیِ ردیاب کار می‌کند.
 * استفاده: <app-jalali-date [iso]="form.date" (isoChange)="form.date = $event" />
 */
@Component({
  selector: 'app-jalali-date',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="jrow">
      <select class="jd" [ngModel]="jd()" (ngModelChange)="setDay($event)" aria-label="روز">
        <option *ngFor="let d of dayOptions()" [ngValue]="d">{{ toFa(d) }}</option>
      </select>
      <select class="jm" [ngModel]="jm()" (ngModelChange)="setMonth($event)" aria-label="ماه">
        <option *ngFor="let m of months; let i = index" [ngValue]="i + 1">{{ m }}</option>
      </select>
      <select class="jy" [ngModel]="jy()" (ngModelChange)="setYear($event)" aria-label="سال">
        <option *ngFor="let y of yearOptions()" [ngValue]="y">{{ toFa(y) }}</option>
      </select>
      <button type="button" class="today" (click)="setToday()" title="امروز">امروز</button>
    </div>
    <div class="preview" *ngIf="preview()">{{ preview() }}</div>
  `,
  styles: [
    `
      :host { display: block; }
      .jrow { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
      select {
        padding: 7px 8px;
        border: 1px solid var(--lp-border, #d7d3ca);
        border-radius: 8px;
        background: var(--lp-surface);
        font: inherit;
        color: inherit;
      }
      .jd { min-width: 64px; }
      .jm { min-width: 96px; }
      .jy { min-width: 84px; }
      .today {
        border: 1px dashed var(--lp-border, #d7d3ca);
        background: transparent;
        border-radius: 8px;
        padding: 6px 10px;
        cursor: pointer;
        font: inherit;
        color: inherit;
      }
      .today:hover { border-style: solid; }
      .preview { font-size: 12px; color: var(--lp-muted, #8a8578); margin-top: 4px; }
    `
  ]
})
export class JalaliDateInputComponent {
  private readonly todayJ = toJalali(new Date());

  readonly months = JALALI_MONTHS;
  readonly jd = signal(this.todayJ.jd);
  readonly jm = signal(this.todayJ.jm);
  readonly jy = signal(this.todayJ.jy);
  readonly preview = signal('');

  @Output() readonly isoChange = new EventEmitter<string>();

  @Input() set iso(value: string | null | undefined) {
    const j = jalaliFromIso(value);
    if (!j) return;
    this.jy.set(j.jy);
    this.jm.set(j.jm);
    this.jd.set(j.jd);
    this.updatePreview();
  }

  constructor() {
    this.setToday();
  }

  readonly toFa = toFaDigits;

  dayOptions(): number[] {
    const len = jalaliMonthLength(this.jy(), this.jm());
    return Array.from({ length: len }, (_, i) => i + 1);
  }

  yearOptions(): number[] {
    const y = this.todayJ.jy;
    return Array.from({ length: 9 }, (_, i) => y - 5 + i);
  }

  setDay(d: number): void {
    this.jd.set(d);
    this.emit();
  }

  setMonth(m: number): void {
    this.jm.set(m);
    this.jd.set(Math.min(this.jd(), jalaliMonthLength(this.jy(), m)));
    this.emit();
  }

  setYear(y: number): void {
    this.jy.set(y);
    this.jd.set(Math.min(this.jd(), jalaliMonthLength(y, this.jm())));
    this.emit();
  }

  setToday(): void {
    const t = toJalali(new Date());
    this.jy.set(t.jy);
    this.jm.set(t.jm);
    this.jd.set(t.jd);
    this.emit();
  }

  private emit(): void {
    const iso = isoFromJalali({ jy: this.jy(), jm: this.jm(), jd: this.jd() });
    this.updatePreview();
    this.isoChange.emit(iso);
  }

  private updatePreview(): void {
    const iso = localTodayIso();
    const d = fromJalali({ jy: this.jy(), jm: this.jm(), jd: this.jd() });
    const weekday = jalaliWeekday(d);
    const monthName = JALALI_MONTHS[this.jm() - 1];
    this.preview.set(`${weekday} ${toFaDigits(this.jd())} ${monthName} ${toFaDigits(this.jy())}${iso === this.currentIso() ? ' (امروز)' : ''}`);
  }

  private currentIso(): string {
    return isoFromJalali({ jy: this.jy(), jm: this.jm(), jd: this.jd() });
  }
}
