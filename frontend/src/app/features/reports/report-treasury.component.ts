import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { SkeletonRowsComponent } from '../../shared/skeleton-rows.component';
import { DailyReport } from '../../core/models/morabbi.models';
import {
  formatDate as formatDateFn,
  planTypeLabel,
  reportPatternLabel,
  reportStyleLabel
} from '../../core/utils/labels';
import { putStructureSeed } from '../../core/utils/report-structure';
import { toFaDigits } from '../../core/utils/jalali';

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
  imports: [CommonModule, SkeletonRowsComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">گنجینۀ گزارش‌ها</h1>
      <p class="hint">
        گزارش‌هایی که مدیران «الگو» دانسته‌اند. دیدنشان فقط برای مدیران است — در متنِ این گزارش‌ها
        نام متربی‌ها هست.
      </p>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>

    <app-skeleton-rows *ngIf="loading()" [rows]="4"></app-skeleton-rows>

    <div class="card empty" *ngIf="!loading() && cards().length === 0">
      هنوز گزارشی به گنجینه نپیوسته. از صفحۀ جزئیات یک گزارش خوب، دکمۀ «⭐ گزارش الگو کن» را بزن.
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

  /** ساختار را به فرم گزارش جدید می‌برد؛ متن هرگز کپی نمی‌شود (نام متربی). */
  takeStructure(c: ModelCard): void {
    putStructureSeed(c.report);
    this.router.navigate(['/reports/new']);
  }
}
