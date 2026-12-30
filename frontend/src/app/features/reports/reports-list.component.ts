import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { SkeletonRowsComponent } from '../../shared/skeleton-rows.component';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { Branch, DailyReport } from '../../core/models/morabbi.models';
import { formatDate as formatDateFn, statusLabel as statusLabelFn } from '../../core/utils/labels';

@Component({
  selector: 'app-reports-list',
  imports: [CommonModule, FormsModule, RouterLink, SkeletonRowsComponent, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">گزارش‌های روزانه</h1>
      <div class="toolbar">
        <select [(ngModel)]="branchFilter" (change)="load()" *ngIf="auth.isStaff()">
          <option [ngValue]="null">همه شعب</option>
          <option *ngFor="let b of branches()" [ngValue]="b.id">{{ b.name }}</option>
        </select>
        <app-help-tip *ngIf="auth.isStaff()" text="اگر مدیر هستید، شعبه مورد نظر را انتخاب کنید تا فقط گزارش‌های همان شعبه نمایش داده شود؛ «همه شعب» یعنی بدون فیلتر." />
        <select [(ngModel)]="statusFilter" (change)="applyStatusFilter()">
          <option value="">همه وضعیت‌ها</option>
          <option *ngFor="let s of statuses" [value]="s">{{ statusLabel(s) }}</option>
        </select>
        <app-help-tip text="فقط گزارش‌هایی با وضعیت انتخاب‌شده را نگه می‌دارد: «پیش‌نویس» ثبت‌نشده‌ها، «ثبت‌شده» در انتظار ارزیابی، «در حال بررسی»، «تأییدشده» و «بازگردانده‌شده» که اصلاح خواسته‌اند." />
        <button class="btn btn-secondary" (click)="exportCsv()">خروجی CSV</button>
        <app-help-tip text="فیلترشدۀ فعلی را با فرمت CSV روی دستگاه شما ذخیره می‌کند؛ برای اکسل و گزارش‌گیری دستی مناسب است." />
        <a routerLink="/reports/new" class="btn">+ گزارش جدید</a>
        <app-help-tip text="فرم نوشتن گزارش روزانه را باز می‌کند؛ می‌توانید اول به‌صورت پیش‌نویس ذخیره کنید و بعداً تکمیل و ثبتش کنید." />
      </div>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>

    <div class="card">
      <app-skeleton-rows *ngIf="loading()" [rows]="6"></app-skeleton-rows>
      <div class="empty" *ngIf="!loading() && filtered().length === 0">گزارشی یافت نشد.</div>
      <table class="lp-table" *ngIf="!loading() && filtered().length > 0">
        <thead>
          <tr>
            <th>تاریخ</th>
            <th>موضوع</th>
            <th>مربی</th>
            <th>شعبه</th>
            <th>وضعیت</th>
            <th>عملیات <app-help-tip text="در هر ردیف: «مشاهده» صفحۀ جزئیات همان گزارش را باز می‌کند و «ویرایش» (فقط برای پیش‌نویس/بازگردانده‌شده) شما را به فرم ویرایش می‌برد. کلیک روی خود ردیف هم همان مشاهده است."></app-help-tip></th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let r of filtered()" class="clickable" (click)="open(r.id)">
            <td>{{ formatDate(r.date) }}</td>
            <td>{{ r.subject }}</td>
            <td>{{ r.instructor?.name ?? '—' }}</td>
            <td>{{ r.branch?.name ?? '—' }}</td>
            <td>
              <span class="badge badge-{{ r.status || 'draft' }}">{{ statusLabel(r.status) }}</span>
            </td>
            <td (click)="$event.stopPropagation()">
              <button class="btn btn-secondary btn-sm" (click)="open(r.id)">مشاهده</button>
              <button
                *ngIf="canEdit(r)"
                class="btn btn-secondary btn-sm"
                (click)="router.navigate(['/reports', r.id, 'edit'])"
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
export class ReportsListComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly router = inject(Router);
  readonly statusLabel = statusLabelFn;
  readonly formatDate = formatDateFn;

  readonly branches = signal<Branch[]>([]);
  readonly reports = signal<DailyReport[]>([]);
  readonly filtered = signal<DailyReport[]>([]);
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
    this.auth.getReports(branchId).subscribe({
      next: (list) => {
        this.reports.set(list);
        this.loading.set(false);
        this.applyStatusFilter();
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'خطا در دریافت گزارش‌ها');
        this.loading.set(false);
      }
    });
  }

  canEdit(r: DailyReport): boolean {
    const u = this.auth.user();
    if (!u) return false;
    if (this.auth.isStaff()) return true;
    return r.instructorId === u.id && (r.status === 'DRAFT' || r.status === 'RETURNED');
  }

  open(id: number): void {
    this.router.navigate(['/reports', id]);
  }

  applyStatusFilter(): void {
    const all = this.reports();
    this.filtered.set(this.statusFilter ? all.filter((r) => r.status === this.statusFilter) : all);
  }

  exportCsv(): void {
    this.auth.exportCsv('reports', 'reports-export.csv').subscribe({
      error: (err: { error?: { message?: string }; message?: string }) =>
        this.error.set(err?.error?.message ?? err?.message ?? 'خطا در خروجی CSV')
    });
  }
}
