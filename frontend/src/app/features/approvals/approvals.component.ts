import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { AuthUserDto } from '../../core/models/morabbi.models';
import { BRANCH_REQUIRED_ROLES, REQUESTABLE_ROLES, roleLabel as roleLabelFn } from '../../core/utils/labels';

@Component({
  selector: 'app-approvals',
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="page-header">
      <h1 class="page-title">تأیید کاربران</h1>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <div class="card">
      <div class="empty" *ngIf="list().length === 0">درخواستی در انتظار نیست.</div>
      <table class="lp-table" *ngIf="list().length > 0">
        <thead>
          <tr>
            <th>نام</th>
            <th>تلفن</th>
            <th>نقش درخواستی</th>
            <th>شعبه</th>
            <th>وضعیت</th>
            <th>عملیات</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let u of list()">
            <td>{{ u.name }}</td>
            <td dir="ltr">{{ u.phone }}</td>
            <td>
              <span>{{ roleLabel(u.requestedRole || u.role) }}</span>
              <div class="req-edit" *ngIf="canEditRequested()">
                <select name="req" [ngModel]="u.requestedRole ?? ''" (ngModelChange)="saveRequested(u, $event)" [disabled]="busyId() === u.id">
                  <option value="">— بدون نقش درخواستی —</option>
                  <option *ngFor="let r of requestableRoles" [value]="r">{{ roleLabel(r) }}</option>
                </select>
              </div>
            </td>
            <td>
              <span *ngIf="u.branchName || u.branchId">{{ u.branchName || '#' + u.branchId }}</span>
              <span class="warn" *ngIf="!u.branchId && needsBranch(u.requestedRole || u.role)">بدون شعبه</span>
            </td>
            <td><span class="badge badge-pending">در انتظار</span></td>
            <td>
              <button class="btn btn-sm" [disabled]="busyId() === u.id" (click)="decide(u, true)">تأیید</button>
              <button class="btn btn-danger btn-sm" [disabled]="busyId() === u.id" (click)="decide(u, false)">
                رد
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="hint" *ngIf="list().length > 0">
        اگر فردی «بدون شعبه» است، پیش از تأیید شعبۀ او را در
        <a routerLink="/users">مدیریت کاربران</a> مشخص کنید.
      </p>
    </div>

    <h2 style="margin-top: 32px">درخواست‌های نقش دوم</h2>
    <div class="card">
      <div class="empty" *ngIf="secondRoles().length === 0">درخواست نقش دومی در انتظار نیست.</div>
      <table class="lp-table" *ngIf="secondRoles().length > 0">
        <thead>
          <tr>
            <th>نام</th>
            <th>نقش اصلی</th>
            <th>نقش دوم درخواستی</th>
            <th>شعبه</th>
            <th>عملیات</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let u of secondRoles()">
            <td>{{ u.name }}</td>
            <td>{{ roleLabel(u.role) }}</td>
            <td>{{ roleLabel(u.secondRole) }}</td>
            <td>
              <span *ngIf="u.branchName || u.branchId">{{ u.branchName || '#' + u.branchId }}</span>
              <span class="warn" *ngIf="!u.branchId && needsBranch(u.secondRole || '')">بدون شعبه</span>
            </td>
            <td>
              <button class="btn btn-sm" [disabled]="busyId() === u.id" (click)="reviewSecond(u, true)">تأیید</button>
              <button class="btn btn-danger btn-sm" [disabled]="busyId() === u.id" (click)="reviewSecond(u, false)">رد</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .warn {
      color: #b45309;
      font-size: 12px;
      font-weight: 600;
    }
    .hint {
      margin: 10px 0 0;
      font-size: 12px;
      color: var(--lp-muted);
    }
    .req-edit {
      margin-top: 6px;
    }
    .req-edit select {
      font-size: 12px;
      padding: 4px 6px;
      border-radius: 6px;
      border: 1px solid var(--lp-border);
      background: var(--lp-surface);
    }
  `
})
export class ApprovalsComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly roleLabel = roleLabelFn;

  needsBranch(role: string): boolean {
    return BRANCH_REQUIRED_ROLES.includes(role);
  }

  readonly list = signal<AuthUserDto[]>([]);
  readonly secondRoles = signal<AuthUserDto[]>([]);
  readonly busyId = signal<number | null>(null);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);

  readonly requestableRoles = REQUESTABLE_ROLES;

  /** فقط مدیر سامانه/مسئول مرکزی نقش درخواستیِ ثبت‌نام را تغییر/حذف می‌کند. */
  canEditRequested(): boolean {
    return this.auth.isAdminManager();
  }

  /** تغییر یا حذف نقش درخواستیِ ثبت‌نام (PATCH /api/users/{id}/requested-role). */
  saveRequested(u: AuthUserDto, role: string): void {
    const current = u.requestedRole ?? '';
    if (role === current) return;
    this.busyId.set(u.id);
    this.error.set(null);
    this.info.set(null);
    this.auth.adminSetRequestedRole(u.id, role || null).subscribe({
      next: () => {
        this.busyId.set(null);
        this.info.set(role ? `نقش درخواستی «${u.name}» به «${this.roleLabel(role)}» تغییر کرد.` : `نقش درخواستی «${u.name}» حذف شد.`);
        this.load();
      },
      error: (err) => {
        this.busyId.set(null);
        this.error.set(err?.error?.message ?? 'خطا در تغییر نقش درخواستی');
      }
    });
  }

  ngOnInit(): void {
    this.load();
    this.loadSecondRoles();
  }

  load(): void {
    this.auth.pendingApprovals().subscribe({
      next: (l) => this.list.set(l),
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت درخواست‌ها')
    });
  }

  loadSecondRoles(): void {
    if (!this.auth.isAdminManager()) return;
    this.auth.pendingSecondRoles().subscribe({
      next: (l) => this.secondRoles.set(l ?? []),
      error: () => this.secondRoles.set([])
    });
  }

  reviewSecond(u: AuthUserDto, approved: boolean): void {
    this.busyId.set(u.id);
    this.error.set(null);
    this.info.set(null);
    this.auth.reviewSecondRole({ userId: u.id, approved }).subscribe({
      next: () => {
        this.busyId.set(null);
        this.info.set(approved ? `نقش دوم «${u.name}» تأیید شد.` : `درخواست نقش دوم «${u.name}» رد شد.`);
        this.loadSecondRoles();
      },
      error: (err) => {
        this.busyId.set(null);
        this.error.set(err?.error?.message ?? 'خطا در تصمیم‌گیری');
      }
    });
  }

  decide(u: AuthUserDto, approved: boolean): void {
    this.busyId.set(u.id);
    this.error.set(null);
    this.info.set(null);
    this.auth.approveUser({ userId: u.id, approved }).subscribe({
      next: () => {
        this.busyId.set(null);
        this.info.set(approved ? `کاربر «${u.name}» تأیید شد.` : `درخواست «${u.name}» رد شد.`);
        this.load();
      },
      error: (err) => {
        this.busyId.set(null);
        this.error.set(err?.error?.message ?? 'خطا در تصمیم‌گیری');
      }
    });
  }
}
