import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { SkeletonRowsComponent } from '../../shared/skeleton-rows.component';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { Branch, LessonPlan } from '../../core/models/morabbi.models';
import { formatDate as formatDateFn, statusLabel as statusLabelFn } from '../../core/utils/labels';

@Component({
  selector: 'app-lesson-plans-list',
  imports: [CommonModule, FormsModule, RouterLink, SkeletonRowsComponent, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">طرح‌های درس</h1>
      <div class="toolbar">
        <select [(ngModel)]="branchFilter" (change)="load()" *ngIf="auth.isStaff()">
          <option [ngValue]="null">همه شعب</option>
          <option *ngFor="let b of branches()" [ngValue]="b.id">{{ b.name }}</option>
        </select>
        <app-help-tip *ngIf="auth.isStaff()" text="اگر مدیر هستید، شعبه مورد نظر را انتخاب کنید تا فقط طرح‌های همان شعبه نمایش داده شود؛ «همه شعب» یعنی بدون فیلتر." />
        <select [(ngModel)]="statusFilter" (change)="applyStatusFilter()">
          <option value="">همه وضعیت‌ها</option>
          <option *ngFor="let s of statuses" [value]="s">{{ statusLabel(s) }}</option>
        </select>
        <app-help-tip text="فقط طرح‌هایی با وضعیت انتخاب‌شده را نگه می‌دارد: «پیش‌نویس» ثبت‌نشده‌ها، «ثبت‌شده» در انتظار ارزیابی، «در حال بررسی»، «تأییدشده» و «بازگردانده‌شده» که اصلاح خواسته‌اند." />
        <button class="btn btn-secondary" (click)="exportCsv()">خروجی CSV</button>
        <app-help-tip text="فیلترشدۀ فعلی را با فرمت CSV روی دستگاه شما ذخیره می‌کند؛ برای اکسل و گزارش‌گیری دستی مناسب است." />
        <a routerLink="/lesson-plans/new" class="btn">+ طرح جدید</a>
        <app-help-tip text="فرم نوشتن طرح درس را باز می‌کند؛ می‌توانید اول به‌صورت پیش‌نویس ذخیره کنید و بعداً تکمیل و ثبتش کنید." />
      </div>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>

    <div class="card">
      <app-skeleton-rows *ngIf="loading()" [rows]="6"></app-skeleton-rows>
      <div class="empty" *ngIf="!loading() && filtered().length === 0">طرح درسی یافت نشد.</div>
      <table class="lp-table" *ngIf="!loading() && filtered().length > 0">
        <thead>
          <tr>
            <th>عنوان</th>
            <th>موضوع</th>
            <th>مربی</th>
            <th>شعبه</th>
            <th>جلسه‌ها</th>
            <th>وضعیت</th>
            <th>عملیات <app-help-tip text="در هر ردیف: «مشاهده» صفحۀ جزئیات همان طرح را باز می‌کند و «ویرایش» (فقط برای پیش‌نویس/بازگردانده‌شده) شما را به فرم ویرایش می‌برد. کلیک روی خود ردیف هم همان مشاهده است؛ نشان ⭐ یعنی طرح الگو است."></app-help-tip></th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let p of filtered()" class="clickable" (click)="open(p.id)">
            <td>{{ p.title }} <span *ngIf="p.isModel" title="طرح الگو">⭐</span></td>
            <td>{{ p.subject || '—' }}</td>
            <td>{{ p.instructor?.name ?? '—' }}</td>
            <td>{{ p.branch?.name ?? '—' }}</td>
            <td>{{ p.sessionCount }}</td>
            <td>
              <span class="badge badge-{{ p.status || 'draft' }}">{{ statusLabel(p.status) }}</span>
            </td>
            <td (click)="$event.stopPropagation()">
              <button class="btn btn-secondary btn-sm" (click)="open(p.id)">مشاهده</button>
              <button
                *ngIf="canEdit(p)"
                class="btn btn-secondary btn-sm"
                (click)="router.navigate(['/lesson-plans', p.id, 'edit'])"
              >
                ویرایش
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  `,
  styles: `
    td {
      font-size: 13px;
    }
    .btn {
      margin-left: 4px;
    }
  `
})
export class LessonPlansListComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly router = inject(Router);
  readonly statusLabel = statusLabelFn;
  readonly formatDate = formatDateFn;

  readonly branches = signal<Branch[]>([]);
  readonly plans = signal<LessonPlan[]>([]);
  readonly filtered = signal<LessonPlan[]>([]);
  readonly error = signal<string | null>(null);
  readonly loading = signal(true);
  readonly statuses = ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'RETURNED'];

  branchFilter: number | null = null;
  statusFilter = '';

  ngOnInit(): void {
    this.auth.getBranches().subscribe((b) => this.branches.set(b));
    this.load();
  }

  load(): void {
    const branchId = this.auth.isStaff() ? (this.branchFilter ?? undefined) : undefined;
    this.auth.getLessonPlans(branchId).subscribe({
      next: (list) => {
        this.plans.set(list);
        this.loading.set(false);
        this.applyStatusFilter();
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'خطا در دریافت طرح‌ها');
        this.loading.set(false);
      }
    });
  }

  canEdit(p: LessonPlan): boolean {
    const u = this.auth.user();
    if (!u) return false;
    if (this.auth.isStaff()) return true;
    return p.instructorId === u.id && (p.status === 'DRAFT' || p.status === 'RETURNED');
  }

  open(id: number): void {
    this.router.navigate(['/lesson-plans', id]);
  }

  applyStatusFilter(): void {
    const all = this.plans();
    this.filtered.set(this.statusFilter ? all.filter((p) => p.status === this.statusFilter) : all);
  }

  exportCsv(): void {
    this.auth.exportCsv('lesson-plans', 'lesson-plans-export.csv').subscribe({
      error: (err: { error?: { message?: string }; message?: string }) =>
        this.error.set(err?.error?.message ?? err?.message ?? 'خطا در خروجی CSV')
    });
  }
}
