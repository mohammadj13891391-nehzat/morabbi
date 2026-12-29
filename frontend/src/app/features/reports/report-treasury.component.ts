import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { SkeletonRowsComponent } from '../../shared/skeleton-rows.component';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { DailyReport } from '../../core/models/morabbi.models';
import {
  formatDate as formatDateFn,
  planTypeLabel,
  reportPatternLabel,
  reportStyleLabel
} from '../../core/utils/labels';
import { putStructureSeed } from '../../core/utils/report-structure';
import { JALALI_MONTHS, toFaDigits, toJalali } from '../../core/utils/jalali';
import { saveBlob } from '../../core/utils/download';

interface ModelCard {
  report: DailyReport;
  expanded: boolean;
}

/**
 * گنجینۀ گزارش‌ها (قدم ۴ کتاب «أصول و روش گزارش‌نویسی»):
 * مدیر گزارش خوب را «الگو» می‌کند تا الگوی نوشتن از دست نرود.
 * ⚠️ برخلاف گنجینۀ طرح‌ها، این صفحه فقط برای مدیران است — گزارش، نام متربی
 * و رازهای حلقه را دارد و انتشار عمومی‌اش امانت‌داری نیست.
 */
@Component({
  selector: 'app-report-treasury',
  imports: [CommonModule, FormsModule, SkeletonRowsComponent, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">گنجینۀ گزارش‌ها <app-help-tip text="اینجا گزارش‌هایی را می‌بینید که مدیران «الگو» علامت زده‌اند. می‌توانید ساختار یک گزارش الگو را بردارید و گزارش جدیدتان را با همان چارچوب بنویسید؛ متن گزارش (به‌خاطر نام متربی‌ها) کپی نمی‌شود." /></h1>
      <p class="hint">
        گزارش‌هایی که مدیران «الگو» دانسته‌اند. دیدنشان فقط برای مدیران است — در متنِ این گزارش‌ها
        نام متربی‌ها هست.
      </p>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>

    <div class="card" style="margin-bottom: 14px">
      <div class="ts-head">
        <div>
          <h3 class="card-title" style="margin: 0">⬇ گزارش ماهانه (PDF)</h3>
          <p class="hint" style="margin: 4px 0 0">
            خلاصهٔ گزارش‌های یک ماه شمسی — برای چاپ و گزارش به مسؤول شعبه.
          </p>
        </div>
        <div class="ts-actions">
          <select [(ngModel)]="pdfMonth" aria-label="ماه">
            <option *ngFor="let m of jalaliMonths; let i = index" [ngValue]="i + 1">{{ m }}</option>
          </select>
          <app-help-tip text="ماه شمسی موردنظر برای گزارش ماهانه را از این کشویی انتخاب کنید؛ مثلاً «دی»." />
          <select [(ngModel)]="pdfYear" aria-label="سال">
            <option *ngFor="let y of pdfYears" [ngValue]="y">{{ toFa(y) }}</option>
          </select>
          <app-help-tip text="سال شمسی را انتخاب کنید؛ شش سال اخیر در فهرست هست." />
          <button type="button" class="btn btn-sm" [disabled]="pdfBusy()" (click)="downloadMonthlyPdf()">
            {{ pdfBusy() ? 'در حال ساخت...' : 'دانلود' }}
          </button>
          <app-help-tip text="با این دکمه یک فایل PDF از خلاصۀ همهٔ گزارش‌های همان ماه ساخته و دانلود می‌شود — مناسب برای چاپ و دادن به مسؤول شعبه. ساخت چند لحظه طول می‌کشد." />
        </div>
      </div>
      <div class="alert alert-error" *ngIf="pdfError()" style="margin-top: 8px">{{ pdfError() }}</div>
    </div>

    <app-skeleton-rows *ngIf="loading()" [rows]="4"></app-skeleton-rows>

    <div class="card empty" *ngIf="!loading() && cards().length === 0">
      هنوز گزارشی به گنجینه نپیوسته. از صفحۀ جزئیات یک گزارش خوب، دکمۀ «⭐ گزارش الگو کن» را بزن.
    </div>

    <div style="margin-top: 10px" *ngIf="!loading() && cards().length > 0">
      <app-help-tip text="در هر کارت: «🧱 برداشت ساختار» چارچوب همان گزارش (نوع، الگو و سبک) را به فرم گزارش جدید می‌برد — متن هرگز کپی نمی‌شود چون نام متربی‌ها دارد؛ «جزئیات» صفحۀ کامل گزارش را باز می‌کند؛ «نگاهی به درون الگو» خلاصه و بخش‌ها را همین‌جا نشان می‌دهد. برچسب‌های رنگی زیر عنوان یعنی: نوع طرح، «الگو»ی ساختاری گزارش (مثلاً توصیفی/تحلیلی) و «سبک» نگارش — برای اینکه سریع بفهمید این نمونه به درد گزارش شما می‌خورد یا نه." />
    </div>

    <div class="card ts-card" *ngFor="let c of cards()" style="margin-top: 14px">
      <div class="ts-head">
        <div>
          <h3 class="card-title" style="margin: 0">⭐ {{ c.report.subject }}</h3>
          <p class="hint" style="margin: 4px 0 0">
            {{ c.report.instructor?.name ?? 'مربی' }}
            <span *ngIf="c.report.branch?.name"> — حلقۀ «{{ c.report.branch?.name }}»</span>
            · {{ formatDate(c.report.date || c.report.createdAt) }}
          </p>
        </div>
        <div class="ts-actions">
          <button type="button" class="btn btn-sm" (click)="takeStructure(c)">🧱 برداشت ساختار</button>
          <button type="button" class="btn btn-secondary btn-sm" (click)="open(c)">جزئیات</button>
        </div>
      </div>

      <p class="ts-note" *ngIf="c.report.modelNote">«{{ c.report.modelNote }}» — به تشخیص مدیر</p>
      <p class="ts-note" *ngIf="!c.report.modelNote">به تشخیص مدیر، الگو شد.</p>

      <p class="ts-chips">
        <span class="ts-chip">{{ typeLabel(c.report.planType) }}</span>
        <span class="ts-chip">الگو: {{ patternLabel(c.report.reportPattern) }}</span>
        <span class="ts-chip">سبک: {{ styleLabel(c.report.reportStyle) }}</span>
        <span class="hint" *ngIf="c.report.attendeesCount">{{ toFa(c.report.attendeesCount) }} حاضر</span>
      </p>

      <button type="button" class="btn btn-secondary btn-sm" (click)="c.expanded = !c.expanded">
        {{ c.expanded ? 'بستن' : 'نگاهی به درون الگو' }}
      </button>
      <dl class="kv" *ngIf="c.expanded">
        <dt>خلاصه</dt>
        <dd>{{ c.report.summary || '—' }}</dd>
        <dt>متن گزارش</dt>
        <dd>{{ c.report.content || '—' }}</dd>
        <dt>توصیه‌ها</dt>
        <dd>{{ c.report.recommendations || '—' }}</dd>
        <dt>چالش‌ها</dt>
        <dd>{{ c.report.challenges || '—' }}</dd>
        <dt>راه‌حل‌ها</dt>
        <dd>{{ c.report.solutions || '—' }}</dd>
        <dt>یادداشت‌های تربیتی</dt>
        <dd>{{ c.report.pedagogicalNotes || '—' }}</dd>
      </dl>
    </div>
  `,
  styles: `
    .ts-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
    .ts-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .ts-note { margin: 10px 0 0; color: #6b4f00; font-size: 13px; }
    .ts-chips { margin: 10px 0 0; display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
    .ts-chip {
      background: var(--lp-info-bg);
      border: 1px solid var(--lp-border);
      color: var(--lp-info);
      border-radius: 999px;
      padding: 2px 10px;
      font-size: 12px;
    }
  `
})
export class ReportTreasuryComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly formatDate = formatDateFn;
  readonly toFa = toFaDigits;
  readonly typeLabel = planTypeLabel;
  readonly patternLabel = reportPatternLabel;
  readonly styleLabel = reportStyleLabel;

  readonly cards = signal<ModelCard[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  // ===== PDF ماهانه (شمسی) =====
  readonly jalaliMonths = JALALI_MONTHS;
  readonly pdfYears: number[];
  pdfMonth: number;
  pdfYear: number;
  readonly pdfBusy = signal(false);
  readonly pdfError = signal<string | null>(null);

  constructor() {
    const t = toJalali(new Date());
    this.pdfYear = t.jy;
    this.pdfMonth = t.jm;
    this.pdfYears = Array.from({ length: 6 }, (_, i) => t.jy - i);
  }

  ngOnInit(): void {
    this.auth.getReportModels().subscribe({
      next: (list) => {
        this.cards.set((list ?? []).map((report) => ({ report, expanded: false })));
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('دریافت گنجینۀ گزارش‌ها ممکن نشد (دسترسی فقط برای مدیران).');
      }
    });
  }

  open(c: ModelCard): void {
    this.router.navigate(['/reports', c.report.id]);
  }

  /** دانلود PDF گزارش‌های یک ماه شمسی (فقط نقش‌های مدیریتی). */
  downloadMonthlyPdf(): void {
    this.pdfBusy.set(true);
    this.pdfError.set(null);
    this.auth.downloadMonthlyPdf(this.pdfYear, this.pdfMonth).subscribe({
      next: (blob) => {
        saveBlob(blob, `reports-${this.pdfYear}-${String(this.pdfMonth).padStart(2, '0')}.pdf`);
        this.pdfBusy.set(false);
      },
      error: (e) => {
        this.pdfBusy.set(false);
        const st = e?.status;
        this.pdfError.set(
          st === 403
            ? 'دسترسی ندارید (این قابلیت فقط برای نقش‌های مدیریتی است).'
            : st === 503
              ? 'سرویس PDF در دسترس نیست.'
              : 'ساخت PDF ناموفق بود.'
        );
      }
    });
  }

  /** ساختار را به فرم گزارش جدید می‌برد؛ متن هرگز کپی نمی‌شود (نام متربی). */
  takeStructure(c: ModelCard): void {
    putStructureSeed(c.report);
    this.router.navigate(['/reports/new']);
  }
}
