import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { AuthService } from '../../core/services/api.service';
import { RoleMatrixCapability, RoleMatrixResult } from '../../core/models/morabbi.models';
import { roleLabel as roleLabelFn } from '../../core/utils/labels';

/**
 * راهنمای نقش‌ها — ماتریس رسمی «هر نقش چه کاری می‌تواند بکند».
 * داده از GET /api/roles/matrix (همان منبع گاردهای سرور)؛ بازخورد #۱۷:
 * کاربر باید بداند هر نقش چه دسترسی‌هایی دارد.
 */
@Component({
  selector: 'app-role-matrix',
  imports: [CommonModule],
  template: `
    <div class="page-header">
      <h1 class="page-title">راهنمای نقش‌ها</h1>
      <p class="page-sub">
        ماتریس رسمی دسترسی‌ها: هر نقش چه کاری می‌تواند بکند و در چه دامنه‌ای.
        اگر چند نقش دارید، می‌توانید از سایدبار بدون خروج بینشان سوییچ کنید.
      </p>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="empty" *ngIf="loading()">در حال بارگذاری…</div>

    <ng-container *ngIf="!loading() && matrix()">
      <!-- نقش‌های من -->
      <div class="card my-card">
        <h3 class="card-title">نقش‌های شما</h3>
        <div class="my-roles">
          <span class="my-chip" *ngFor="let r of matrix()!.myRoles">{{ roleLabel(r) }}</span>
        </div>
        <p class="hint" *ngIf="matrix()!.myRoles.length > 1">
          شما بیش از یک نقش دارید — از انتخابگر «تغییر نقش» در سایدبار، بدون خروج بینشان سوییچ کنید؛
          در این حالت دسترسی‌ها در سمت سرور فقط روی نقش انتخابی باز می‌ماند.
        </p>
      </div>

      <!-- توانایی‌های من -->
      <div class="card">
        <h3 class="card-title">دسترسی‌های فعال شما ({{ mineCount() }})</h3>
        <ul class="mine-list">
          <li *ngFor="let cap of myCapabilities()">
            <strong>{{ cap.label }}</strong>
            <span class="desc">{{ cap.description }}</span>
          </li>
        </ul>
      </div>

      <!-- ماتریس کامل -->
      <div class="card matrix-card">
        <h3 class="card-title">ماتریس کامل (نقش × توانایی)</h3>
        <div class="matrix-wrap">
          <table class="lp-table matrix-table">
            <thead>
              <tr>
                <th>توانایی</th>
                <th class="center" *ngFor="let c of matrix()!.roles">{{ c.label }}</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let cap of matrix()!.capabilities">
                <td>
                  <strong>{{ cap.label }}</strong>
                  <div class="note">{{ cap.description }}</div>
                </td>
                <td class="center" *ngFor="let c of matrix()!.roles">
                  <span class="dot" [class.on]="capHas(cap, c.value)" [title]="capHas(cap, c.value) ? 'دارد' : 'ندارد'">
                    {{ capHas(cap, c.value) ? '✓' : '' }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- دامنهٔ هر نقش -->
      <div class="card">
        <h3 class="card-title">دامنهٔ دادهٔ هر نقش</h3>
        <table class="lp-table">
          <thead>
            <tr>
              <th>نقش</th>
              <th>دامنهٔ داده</th>
              <th>نیاز به شعبه</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let c of matrix()!.roles">
              <td>{{ c.label }}</td>
              <td>{{ c.scope }}</td>
              <td>{{ c.needsBranch ? 'بله (حتمي)' : 'خیر' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </ng-container>
  `,
  styles: `
    .page-sub {
      margin: 6px 0 0;
      font-size: 13px;
      color: var(--lp-muted);
    }
    .empty {
      padding: 30px;
      text-align: center;
      color: var(--lp-muted);
    }
    .hint {
      margin: 10px 0 0;
      font-size: 12px;
      color: var(--lp-muted);
    }
    .my-roles {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .my-chip {
      background: #e6f4ea;
      color: #2f855a;
      border-radius: 999px;
      padding: 4px 12px;
      font-size: 13px;
      font-weight: 600;
    }
    .mine-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .mine-list li {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 8px 10px;
      background: var(--lp-surface-2);
      border-radius: 8px;
      font-size: 13px;
    }
    .mine-list .desc {
      color: var(--lp-muted);
      font-size: 12px;
    }
    .matrix-card {
      overflow: hidden;
    }
    .matrix-wrap {
      overflow-x: auto;
    }
    .matrix-table {
      min-width: 760px;
    }
    .matrix-table th,
    .matrix-table td {
      white-space: nowrap;
    }
    .matrix-table td:first-child {
      white-space: normal;
      min-width: 220px;
    }
    .center {
      text-align: center;
    }
    .note {
      font-size: 11px;
      color: var(--lp-muted);
    }
    .dot {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: var(--lp-surface-2);
      color: transparent;
      font-size: 12px;
      font-weight: 700;
    }
    .dot.on {
      background: #e6f4ea;
      color: #2f855a;
    }
  `
})
export class RoleMatrixComponent implements OnInit {
  private readonly auth = inject(AuthService);
  readonly roleLabel = roleLabelFn;

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly matrix = signal<RoleMatrixResult | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.auth.getRoleMatrix().subscribe({
      next: (m) => {
        this.matrix.set(m);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'خطا در دریافت ماتریس نقش‌ها');
        this.loading.set(false);
      }
    });
  }

  /** توانایی‌هایی که کاربر فعلی (اتحاد نقش‌های فعال) دارد. */
  myCapabilities(): RoleMatrixCapability[] {
    const m = this.matrix();
    if (!m) return [];
    const mine = new Set(m.mine);
    return m.capabilities.filter((c) => mine.has(c.key));
  }

  mineCount(): number {
    const m = this.matrix();
    return m ? m.mine.length : 0;
  }

  capHas(cap: RoleMatrixCapability, role: string): boolean {
    return cap.roles.includes(role);
  }
}
