import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/api.service';
import { PushService } from '../../core/services/push.service';
import { Branch, BranchManagerInfo } from '../../core/models/morabbi.models';
import { BRANCH_REQUIRED_ROLES, REQUESTABLE_ROLES, roleLabel as roleLabelFn } from '../../core/utils/labels';

@Component({
  selector: 'app-profile',
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <h1 class="page-title">پروفایل</h1>
    </div>

    <div class="grid-2">
      <div class="card" *ngIf="auth.user()">
        <h3 class="card-title">مشخصات حساب</h3>
        <dl class="kv">
          <dt>نام</dt>
          <dd>{{ auth.user()!.name }}</dd>
          <dt>تلفن</dt>
          <dd dir="ltr">{{ auth.user()!.phone }}</dd>
          <dt>کد ملی</dt>
          <dd dir="ltr">{{ auth.user()!.nationalId || '—' }}</dd>
          <dt>نقش</dt>
          <dd>{{ roleLabel(auth.user()!.role) }}</dd>
          <dt>وضعیت تأیید</dt>
          <dd>{{ auth.user()!.approvalStatus }}</dd>
          <dt>امتیاز کل</dt>
          <dd>{{ auth.user()!.totalPoints }}</dd>
          <dt>تشویق‌ها</dt>
          <dd>{{ auth.user()!.recognitionsCount }}</dd>
        </dl>
      </div>

      <div class="card">
        <h3 class="card-title">تغییر رمز عبور</h3>
        <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
        <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>
        <form (ngSubmit)="change()">
          <div class="field">
            <label>رمز فعلی</label>
            <input name="old" type="password" [(ngModel)]="oldPassword" required />
          </div>
          <div class="field">
            <label>رمز جدید</label>
            <input name="new" type="password" [(ngModel)]="newPassword" required />
          </div>
          <button class="btn" [disabled]="busy()">تغییر رمز</button>
        </form>
      </div>

      <div class="card">
        <h3 class="card-title">حریم خصوصی فعالیت‌ها</h3>
        <p class="hint">
          گزارش‌ها و طرح‌درس‌های شما فقط برای کادر تربیتی شعبهٔ خودتان و مسؤول سامانه قابل
          مشاهده است؛ سایر کاربران چیزی نمی‌بینند. وظایف و خاطرات شما خصوصی است. بازخوردی که
          در فهرست عمومی می‌فرستید بدون نمایش نام شماست.
        </p>
      </div>
    </div>

    <div class="card">
      <h3 class="card-title">ارتباط با مسؤول شعبه</h3>
      <div class="alert alert-error" *ngIf="contactError()">{{ contactError() }}</div>
      <div class="empty" *ngIf="branchManagers().length === 0">
        هنوز مسؤول شعبه‌ای برای شعبهٔ شما ثبت نشده است.
      </div>
      <div class="contact-list" *ngIf="branchManagers().length > 0">
        <div class="contact-row" *ngFor="let m of branchManagers()">
          <div class="contact-info">
            <span class="contact-name">{{ m.name }}</span>
            <span class="contact-role">{{ roleLabel(m.role) }}</span>
          </div>
          <a class="btn btn-secondary btn-sm" dir="ltr" [href]="'tel:' + m.phone">{{ m.phone }}</a>
          <button class="btn btn-sm" (click)="copyPhone(m.phone)">{{ copiedPhone() === m.phone ? 'کپی شد ✓' : 'کپی تلفن' }}</button>
        </div>
      </div>
    </div>

    <div class="card">
      <h3 class="card-title">نقش دوم (با تأیید مدیر)</h3>
      <p class="hint">
        اگر در کنار نقش اصلی، مسئولیت دیگری دارید (مثلاً مربی هستید و مسئول شعبه هم شده‌اید)،
        نقش دوم را درخواست کنید؛ پس از تأیید مدیر، دسترسی آن برای شما فعال می‌شود.
      </p>

      <div class="alert alert-success" *ngIf="secondRoleText()">نقش دوم فعلی: {{ secondRoleText() }}</div>

      <div class="grid-2">
        <div class="field">
          <label>نقش دوم مورد نظر</label>
          <select name="secondRole" [(ngModel)]="secondRole" (ngModelChange)="onSecondRoleChange()">
            <option *ngFor="let r of secondRoleOptions" [value]="r">{{ roleLabel(r) }}</option>
          </select>
        </div>
        <div class="field" *ngIf="secondNeedsBranch()">
          <label>شعبه <span class="req">(ضروری)</span></label>
          <select name="secondBranch" [(ngModel)]="secondBranchId">
            <option [ngValue]="null">— انتخاب شعبه —</option>
            <option *ngFor="let b of branches()" [ngValue]="b.id">{{ b.name }}</option>
          </select>
        </div>
      </div>

      <div class="field">
        <label>توضیح برای مدیر (اختیاری)</label>
        <input name="secondReason" [(ngModel)]="secondReason" placeholder="مثلاً: در حلقۀ خواهران به مربی یار نیاز است" />
      </div>

      <button class="btn" [disabled]="secondBusy() || (secondNeedsBranch() && secondBranchId === null)" (click)="requestSecond()">
        {{ auth.user()?.secondRole ? 'به‌روزرسانی درخواست نقش دوم' : 'ثبت درخواست نقش دوم' }}
      </button>
      <p class="hint" *ngIf="secondInfo()">{{ secondInfo() }}</p>
    </div>

    <div class="card">
      <h3 class="card-title">اعلان‌های فوری</h3>
      <div class="alert" *ngIf="!push.supported">مرورگر شما از اعلان‌های فوری پشتیبانی نمی‌کند.</div>
      <div *ngIf="push.supported">
        <div class="alert alert-success" *ngIf="push.enabled()">
          اعلان‌های فوری فعال است؛ پیام‌های سیستم مستقیم روی دستگاه شما نمایش داده می‌شوند.
        </div>
        <div class="alert" *ngIf="!push.enabled() && !push.error()">اعلان‌های فوری در حال حاضر غیرفعال است.</div>
        <div class="alert alert-error" *ngIf="push.error()">{{ push.error() }}</div>
        <button class="btn" [disabled]="push.busy()" (click)="togglePush()">
          {{ push.enabled() ? 'غیرفعال‌کردن اعلان‌های فوری' : 'فعال‌کردن اعلان‌های فوری' }}
        </button>
      </div>
    </div>
  `,
  styles: `
    .hint {
      margin: 6px 0 0;
      font-size: 12px;
      color: var(--lp-muted);
    }
    .contact-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .contact-row {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      border: 1px solid var(--lp-border);
      border-radius: 10px;
      padding: 8px 12px;
    }
    .contact-info {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .contact-name {
      font-weight: 600;
    }
    .contact-role {
      font-size: 12px;
      color: var(--lp-muted);
    }
    .req {
      color: #c53030;
      font-size: 12px;
    }
  `
})
export class ProfileComponent {
  readonly auth = inject(AuthService);
  readonly push = inject(PushService);
  readonly roleLabel = roleLabelFn;
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);

  readonly branches = signal<Branch[]>([]);
  readonly secondBusy = signal(false);
  readonly secondInfo = signal<string | null>(null);
  readonly secondRoleText = signal<string | null>(null);
  readonly secondNeedsBranch = signal(false);
  secondRole = '';
  secondBranchId: number | null = null;
  secondReason = '';

  /** مسؤولین شعبهٔ کاربر جاری (بازخورد #۲۰ — «ارتباط با مسؤول شعبه»). */
  readonly branchManagers = signal<BranchManagerInfo[]>([]);
  readonly contactError = signal<string | null>(null);
  readonly copiedPhone = signal<string | null>(null);

  oldPassword = '';
  newPassword = '';

  get secondRoleOptions(): string[] {
    const current = this.auth.user()?.role;
    return REQUESTABLE_ROLES.filter((r) => r !== current);
  }

  ngOnInit(): void {
    this.push.refresh();
    this.auth.publicBranches().subscribe({
      next: (list) => this.branches.set(list as Branch[]),
      error: () => {}
    });
    const user = this.auth.user();
    this.secondRole = user?.secondRole ?? '';
    this.secondBranchId = user?.branchId ?? null;
    this.onSecondRoleChange();
    this.refreshSecondRoleText();
    this.loadBranchManagers();
  }

  loadBranchManagers(): void {
    const user = this.auth.user();
    if (!user?.branchId) return;
    this.auth.myBranchManagers().subscribe({
      next: (list) => this.branchManagers.set(list),
      error: (err) => this.contactError.set(err?.error?.message ?? 'دریافت مسئولین شعبه ناموفق بود.')
    });
  }

  copyPhone(phone: string): void {
    if (!phone) return;
    const done = () => {
      this.copiedPhone.set(phone);
      setTimeout(() => {
        if (this.copiedPhone() === phone) this.copiedPhone.set(null);
      }, 1500);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(phone).then(done).catch(() => this.fallbackCopy(phone, done));
    } else {
      this.fallbackCopy(phone, done);
    }
  }

  private fallbackCopy(text: string, done: () => void): void {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      // ignore
    }
    document.body.removeChild(ta);
    done();
  }

  onSecondRoleChange(): void {
    this.secondNeedsBranch.set(BRANCH_REQUIRED_ROLES.includes(this.secondRole));
  }

  requestSecond(): void {
    const user = this.auth.user();
    if (!user) return;
    if (this.secondNeedsBranch() && this.secondBranchId === null) {
      this.secondInfo.set('برای این نقش شعبه را انتخاب کنید.');
      return;
    }
    this.secondBusy.set(true);
    this.secondInfo.set(null);
    this.auth
      .requestSecondRole({ role: this.secondRole, branchId: this.secondBranchId, reason: this.secondReason || null })
      .subscribe({
        next: (res) => {
          this.secondBusy.set(false);
          this.secondReason = '';
          this.auth.refreshUser().subscribe({
            next: () => {
              this.refreshSecondRoleText();
              this.secondInfo.set(res.message);
            },
            error: () => {
              this.refreshSecondRoleText();
              this.secondInfo.set(res.message);
            }
          });
        },
        error: (err) => {
          this.secondBusy.set(false);
          this.secondInfo.set(err?.error?.message ?? 'خطا در ثبت درخواست نقش دوم');
        }
      });
  }

  private refreshSecondRoleText(): void {
    const user = this.auth.user();
    if (!user?.secondRole) {
      this.secondRoleText.set(null);
      return;
    }
    const label = roleLabelFn(user.secondRole);
    const status =
      user.secondRoleStatus === 'approved' ? 'تأییدشده' : user.secondRoleStatus === 'pending' ? 'در انتظار تأیید مدیر' : 'ردشده';
    this.secondRoleText.set(`${label} — ${status}`);
  }

  togglePush(): void {
    if (this.push.enabled()) {
      this.push.disable();
    } else {
      this.push.enable();
    }
  }

  change(): void {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    this.auth.changePassword({ oldPassword: this.oldPassword, newPassword: this.newPassword }).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.info.set(res.message);
        this.oldPassword = '';
        this.newPassword = '';
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(err?.error?.message ?? 'خطا در تغییر رمز');
      }
    });
  }
}
