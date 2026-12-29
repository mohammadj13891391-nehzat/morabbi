import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/api.service';
import { Branch, PolicyItem, PolicyListResult } from '../../core/models/morabbi.models';
import { HelpTipComponent } from '../../shared/help-tip.component';

const CATEGORY_LABELS: Record<string, string> = {
  training: 'آموزش',
  evaluation: 'ارزیابی',
  culture: 'فرهنگی',
  admin: 'اداری',
  other: 'سایر'
};

const STATUS_LABELS: Record<string, string> = {
  draft: 'پیش‌نویس',
  active: 'جاری',
  completed: 'تکمیل‌شده',
  archived: 'بایگانی'
};

const PRIORITY_LABELS: Record<string, string> = {
  HIGH: 'اولویت بالا',
  MED: 'اولویت متوسط',
  LOW: 'اولویت پایین'
};

@Component({
  selector: 'app-policies',
  imports: [CommonModule, FormsModule, HelpTipComponent],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">سیاست‌ها و خط‌مربیان <app-help-tip text="این فهرست سیاست‌های ابلاغی و وضعیت اجرای آن‌ها در شعب است. رنگ برچسب‌ها: قرمز = اولویت بالا، سبز = تکمیل‌شده، و «مهلت گذشته» یعنی سررسید اجرا رد شده است."></app-help-tip></h1>
        <p class="page-subtitle">پیگیری اجرای سیاست‌های ستادی در شعب</p>
        <app-help-tip text="روی هر کارت: دکمه «حذف» مخصوص مدیر و مسئول است و پس از تأیید، سیاست با سابقۀ اجرای آن حذف می‌شود؛ مسئول هر شعبه هم می‌تواند درصد پیشرفت را وارد کرده و با «ثبت» ذخیره کند تا در نوار سبز آن شعبه دیده شود." />
      </div>
      <button class="btn" type="button" *ngIf="canManage()" (click)="showForm.set(!showForm())">
        {{ showForm() ? 'بستن فرم' : '+ سیاست جدید' }}
      </button>
      <app-help-tip text="فرم تعریف سیاست جدید را باز (و با «بستن فرم» دوباره ببندید)؛ این دکمه را فقط مدیر و مسئول سامانه می‌بینند." />
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <!-- Create form (admin/manager) -->
    <div class="card" *ngIf="canManage() && showForm()" style="margin-bottom: 16px">
      <h3 class="card-title">تعریف سیاست و ابلاغ به شعب <app-help-tip text="اینجا سیاست جدید را تعریف و همان لحظه به شعبه‌هایی که انتخاب می‌کنید ابلاغ می‌نمایید؛ پس از ثبت، کارت سیاست در فهرست پایین ظاهر می‌شود."></app-help-tip></h3>
      <div class="form-grid">
        <label class="field">
          <span>عنوان * <app-help-tip text="یک عنوان کوتاه و گویا بنویسید تا شعب بدانند دقیقاً چه چیزی از آن‌ها خواسته شده؛ مثلاً «تقویت نماز صبح»."></app-help-tip></span>
          <input type="text" [(ngModel)]="fTitle" placeholder="مثلاً: تقویت نماز صبح" />
        </label>
        <label class="field">
          <span>حوزه <app-help-tip text="حوزۀ سیاست را انتخاب کنید (آموزش، ارزیابی، فرهنگی، اداری یا سایر) تا در فهرست و گزارش‌ها درست دسته‌بندی شود."></app-help-tip></span>
          <select [(ngModel)]="fCategory">
            <option value="training">آموزش</option>
            <option value="evaluation">ارزیابی</option>
            <option value="culture">فرهنگی</option>
            <option value="admin">اداری</option>
            <option value="other">سایر</option>
          </select>
        </label>
        <label class="field">
          <span>اولویت <app-help-tip text="اهمیت اجرای سیاست را مشخص می‌کند؛ «بالا» با برچسب قرمز روی کارت برجسته می‌شود تا شعب زودتر سراغش بروند."></app-help-tip></span>
          <select [(ngModel)]="fPriority">
            <option value="HIGH">بالا</option>
            <option value="MED">متوسط</option>
            <option value="LOW">پایین</option>
          </select>
        </label>
        <label class="field">
          <span>مهلت اجرا <app-help-tip text="آخرین مهلت اجرای سیاست را از تقویم انتخاب کنید؛ پس از آن تاریخ، کارت سیاست برچسب هشدار «مهلت گذشته» می‌گیرد."></app-help-tip></span>
          <input type="date" [(ngModel)]="fDue" />
        </label>
        <label class="field field-wide">
          <span>شرح سیاست <app-help-tip text="هدف و نحوۀ اجرای سیاست را توضیح دهید؛ هرچه دقیق‌تر بنویسید، شعب بهتر و یکسان‌تر اجرا می‌کنند."></app-help-tip></span>
          <textarea rows="2" [(ngModel)]="fDesc" placeholder="اهداف و نحوه اجرا..."></textarea>
        </label>
        <div class="field field-wide">
          <span>ابلاغ به شعب <app-help-tip text="با تیک زدن، شعبه‌هایی که باید این سیاست را اجرا کنند مشخص کنید؛ اگر هیچ شعبه‌ای را انتخاب نکنید، سیاست ثبت می‌شود ولی برای شعبه‌ای ابلاغ نمی‌شود."></app-help-tip></span>
          <div class="branch-checks">
            <label class="branch-check" *ngFor="let b of branches()">
              <input type="checkbox" [checked]="fBranches.includes(b.id)" (change)="toggleBranch(b.id)" />
              {{ b.name }}
            </label>
          </div>
        </div>
      </div>
      <div style="margin-top: 10px">
        <button class="btn" type="button" [disabled]="busy() || !fTitle.trim()" (click)="create()">
          {{ busy() ? 'در حال ثبت...' : 'ثبت و ابلاغ' }}
        </button>
        <app-help-tip text="سیاست ساخته و برای شعبۀ انتخابی ارسال می‌شود؛ فرم بسته می‌شود و پیام تأیید سبز را در بالای صفحه می‌بینید." />
      </div>
    </div>

    <!-- Status filter -->
    <div class="filters" *ngIf="auth.isStaff()">
      <button class="chip" *ngFor="let s of statusFilters" [class.chip-on]="status() === s.key"
        (click)="setStatus(s.key)">{{ s.label }}</button>
      <app-help-tip text="با این دکمه‌ها فهرست را بر اساس وضعیت فیلتر می‌کنید (مثلاً فقط «جاری»)؛ دوباره زدن روی «همه» همه سیاست‌ها را برمی‌گرداند." />
    </div>

    <div class="empty card" *ngIf="!loading() && list().length === 0">سیاستی ثبت نشده است.</div>

    <div class="card policy-card" *ngFor="let p of list()">
      <div class="policy-head">
        <div>
          <span class="policy-title">{{ p.title }}</span>
          <span class="badge" [class.badge-hi]="p.priority === 'HIGH'">{{ priorityLabel(p.priority) }}</span>
          <span class="badge badge-cat">{{ categoryLabel(p.category) }}</span>
          <span class="badge" [class.badge-done]="p.status === 'completed'">{{ statusLabel(p.status) }}</span>
          <span class="badge badge-warn" *ngIf="p.isOverdue">مهلت گذشته</span>
        </div>
        <div class="policy-side">
          <span class="due" dir="ltr" *ngIf="p.dueDate">تا {{ p.dueDate.slice(0, 10) }}</span>
          <button class="btn btn-danger btn-sm" *ngIf="canManage()" (click)="remove(p)">حذف</button>
        </div>
      </div>
      <p class="policy-desc" *ngIf="p.description">{{ p.description }}</p>
      <div class="policy-meta">
        <span *ngIf="p.ownerName">مصوب: {{ p.ownerName }}</span>
        <span>ابلاغ: {{ p.rollouts.length }} شعبه</span>
        <span *ngIf="auth.isStaff()">میانگین پیشرفت: {{ p.avgProgress ?? 0 }}٪</span>
      </div>

      <div class="rollouts">
        <div class="rollout" *ngFor="let r of p.rollouts">
          <div class="rollout-name">{{ r.branchName }}</div>
          <div class="progress-track">
            <div class="progress-fill" [class.fill-done]="r.progressPercent >= 100"
              [style.width.%]="r.progressPercent"></div>
          </div>
          <div class="rollout-pct">{{ r.progressPercent }}%</div>
          <div class="rollout-edit" *ngIf="canEditBranch(r.branchId)">
            <input class="pct-input" type="number" min="0" max="100" step="5"
              [value]="r.progressPercent" #pct />
            <button class="btn btn-sm" [disabled]="busyKey() === p.id + '-' + r.branchId"
              (click)="saveProgress(p, r.branchId, pct)">ثبت</button>
          </div>
          <div class="rollout-notes" *ngIf="r.notes">{{ r.notes }}</div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .form-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 10px;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 12px;
    }
    .field span { color: var(--lp-muted); }
    .field input, .field select, .field textarea {
      padding: 7px 9px;
      border: 1px solid var(--lp-border);
      border-radius: 8px;
      font: inherit;
      background: var(--lp-surface-2);
    }
    .field-wide { grid-column: 1 / -1; }
    .branch-checks {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 4px;
    }
    .branch-check {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: var(--lp-surface-2);
      border-radius: 20px;
      padding: 4px 10px;
      font-size: 12px;
      cursor: pointer;
    }
    .filters { display: flex; gap: 6px; margin-bottom: 12px; flex-wrap: wrap; }
    .chip {
      border: 1px solid var(--lp-border);
      background: var(--lp-surface);
      border-radius: 20px;
      padding: 4px 12px;
      font-size: 12px;
      cursor: pointer;
    }
    .chip-on { background: var(--lp-primary, #2f855a); color: #fff; border-color: var(--lp-primary, #2f855a); }
    .policy-card { margin-bottom: 12px; }
    .policy-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
      flex-wrap: wrap;
    }
    .policy-title { font-weight: 700; font-size: 15px; margin-left: 8px; }
    .policy-side { display: flex; align-items: center; gap: 8px; }
    .due { font-size: 12px; color: var(--lp-muted); }
    .policy-desc { font-size: 13px; color: #44614f; margin: 6px 0 0; }
    .policy-meta {
      display: flex;
      gap: 14px;
      font-size: 12px;
      color: var(--lp-muted);
      margin: 6px 0 8px;
      flex-wrap: wrap;
    }
    .badge-hi { background: #fdeaea; color: #a33; }
    .badge-cat { background: var(--lp-info-bg); color: var(--lp-info); }
    .badge-done { background: #e6f4ea; color: #2f855a; }
    .rollouts { display: flex; flex-direction: column; gap: 6px; }
    .rollout {
      display: grid;
      grid-template-columns: 140px 1fr 44px auto;
      align-items: center;
      gap: 10px;
      padding: 6px 0;
      border-top: 1px dashed #e3ebe5;
    }
    .rollout-name { font-size: 13px; font-weight: 600; }
    .rollout-pct { font-size: 12px; font-weight: 700; color: var(--lp-primary, #2f855a); }
    .progress-track {
      height: 10px;
      background: var(--lp-surface-2);
      border-radius: 6px;
      overflow: hidden;
    }
    .progress-fill {
      height: 100%;
      background: linear-gradient(90deg, #4aa37a, #2f855a);
      border-radius: 6px;
      transition: width .3s;
    }
    .fill-done { background: #2f855a; }
    .rollout-edit { display: flex; gap: 6px; align-items: center; }
    .pct-input {
      width: 62px;
      padding: 5px 7px;
      border: 1px solid var(--lp-border);
      border-radius: 8px;
      font: inherit;
      direction: ltr;
    }
    .rollout-notes {
      grid-column: 1 / -1;
      font-size: 11px;
      color: var(--lp-muted);
    }
    .empty { text-align: center; color: var(--lp-muted); padding: 24px; }
  `]
})
export class PoliciesComponent implements OnInit {
  readonly auth = inject(AuthService);

  readonly statusFilters = [
    { key: '', label: 'همه' },
    { key: 'active', label: 'جاری' },
    { key: 'completed', label: 'تکمیل‌شده' },
    { key: 'draft', label: 'پیش‌نویس' },
    { key: 'archived', label: 'بایگانی' }
  ];

  readonly list = signal<PolicyItem[]>([]);
  readonly branches = signal<Branch[]>([]);
  readonly status = signal('');
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly busyKey = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly showForm = signal(false);

  fTitle = '';
  fDesc = '';
  fCategory = 'training';
  fPriority = 'MED';
  fDue = '';
  fBranches: number[] = [];

  ngOnInit(): void {
    this.load();
    if (this.canManage()) {
      this.auth.getBranches().subscribe({
        next: (b) => this.branches.set(b),
        error: () => {}
      });
    }
  }

  canManage(): boolean {
    const role = this.auth.user()?.role;
    return role === 'admin' || role === 'manager';
  }

  canEditBranch(branchId: number): boolean {
    const u = this.auth.user();
    if (!u) return false;
    if (u.role === 'admin' || u.role === 'manager') return true;
    if (u.role !== 'branch_manager' && u.role !== 'branch_exec_manager') return false;
    // چندشعبگی: شعبه‌های مؤثر (اصلی + اضافی) از /api/auth/me
    return (u.branchIds ?? []).includes(branchId) || u.branchId === branchId;
  }

  categoryLabel(c: string): string { return CATEGORY_LABELS[c] ?? c; }
  statusLabel(s: string): string { return STATUS_LABELS[s] ?? s; }
  priorityLabel(p: string): string { return PRIORITY_LABELS[p] ?? p; }

  load(): void {
    this.loading.set(true);
    this.auth.getPolicies(this.status() || undefined).subscribe({
      next: (r: PolicyListResult) => {
        this.list.set(r.policies);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'خطا در دریافت سیاست‌ها');
        this.loading.set(false);
      }
    });
  }

  setStatus(s: string): void {
    this.status.set(s);
    this.load();
  }

  toggleBranch(id: number): void {
    const i = this.fBranches.indexOf(id);
    if (i >= 0) this.fBranches.splice(i, 1);
    else this.fBranches.push(id);
  }

  create(): void {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    const due = this.fDue ? new Date(this.fDue + 'T12:00:00Z').toISOString() : null;
    this.auth.createPolicy({
      title: this.fTitle.trim(),
      description: this.fDesc.trim() || null,
      category: this.fCategory,
      priority: this.fPriority,
      dueDate: due,
      branchIds: this.fBranches.length ? [...this.fBranches] : undefined
    }).subscribe({
      next: () => {
        this.busy.set(false);
        this.info.set('سیاست ثبت و برای شعب ابلاغ شد ✅');
        this.fTitle = '';
        this.fDesc = '';
        this.fDue = '';
        this.fBranches = [];
        this.showForm.set(false);
        this.load();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(err?.error?.message ?? 'خطا در ثبت سیاست');
      }
    });
  }

  saveProgress(p: PolicyItem, branchId: number, input: HTMLInputElement): void {
    const pct = Math.max(0, Math.min(100, Number(input.value) || 0));
    this.busyKey.set(p.id + '-' + branchId);
    this.error.set(null);
    this.auth.setPolicyProgress(p.id, branchId, pct).subscribe({
      next: (d) => {
        this.busyKey.set(null);
        const mine = d.rollouts.find((r) => r.branchId === branchId);
        this.list.update((items) => items.map((it) => {
          if (it.id !== p.id) return it;
          const rollouts = it.rollouts.map((r) => r.branchId === branchId && mine ? { ...r, progressPercent: mine.progressPercent } : r);
          const avg = rollouts.length ? Math.round((rollouts.reduce((s, r) => s + r.progressPercent, 0) / rollouts.length) * 10) / 10 : 0;
          return { ...it, rollouts, avgProgress: avg };
        }));
        input.value = String(pct);
      },
      error: (err) => {
        this.busyKey.set(null);
        this.error.set(err?.error?.message ?? 'خطا در ثبت پیشرفت');
      }
    });
  }

  remove(p: PolicyItem): void {
    if (!confirm(`حذف سیاست «${p.title}»؟`)) return;
    this.error.set(null);
    this.auth.deletePolicy(p.id).subscribe({
      next: () => {
        this.info.set('سیاست حذف شد.');
        this.load();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در حذف سیاست')
    });
  }
}
