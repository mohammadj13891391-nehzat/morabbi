import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { RegisterPayload } from '../../core/models/morabbi.models';
import { roleLabel, REQUESTABLE_ROLES, BRANCH_REQUIRED_ROLES } from '../../core/utils/labels';
import { isValidMobile, normalizePhone } from '../../core/utils/phone';

@Component({
  selector: 'app-login',
  imports: [CommonModule, FormsModule],
  template: `
    <div class="login-wrap">
      <div class="login-card">
        <img class="login-logo" src="assets/logo-256.png" alt="نشان مربی" />
        <div class="login-brand">مربی</div>
        <div class="login-sub" *ngIf="mode() === 'login'">سامانه تربیت مربیان</div>
        <div class="login-sub" *ngIf="mode() === 'register'">ثبت‌نام در سامانه</div>

        <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
        <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

        <form (ngSubmit)="submit()" *ngIf="mode() === 'login'">
          <div class="field">
            <label>شماره تلفن</label>
            <input name="phone" [(ngModel)]="phone" dir="ltr" placeholder="0912..." required />
          </div>
          <div class="field">
            <label>رمز عبور</label>
            <input name="password" type="password" [(ngModel)]="password" required />
          </div>
          <button class="btn" style="width: 100%" [disabled]="busy()">ورود</button>
          <div class="login-switch">
            هنوز ثبت‌نام نکرده‌اید؟
            <a (click)="mode.set('register')">ثبت‌نام کنید</a>
          </div>
        </form>

        <form (ngSubmit)="submit()" *ngIf="mode() === 'register'">
          <div class="field">
            <label>نام و نام خانوادگی</label>
            <input name="name" [(ngModel)]="reg.name" required />
          </div>
          <div class="field">
            <label>شماره تلفن</label>
            <input name="phone" [(ngModel)]="reg.phone" dir="ltr" placeholder="0912..." required />
          </div>
          <div class="field">
            <label>کد ملی (اختیاری)</label>
            <input name="nationalId" [(ngModel)]="reg.nationalId" dir="ltr" />
          </div>
          <div class="field">
            <label>رمز عبور</label>
            <input name="password" type="password" [(ngModel)]="reg.password" required />
          </div>
          <div class="field">
            <label>نقش مورد درخواست</label>
            <select name="role" [(ngModel)]="reg.requestedRole" (ngModelChange)="onRoleChange()">
              <option *ngFor="let r of requestableRoles" [value]="r">{{ roleLabel(r) }}</option>
            </select>
          </div>
          <div class="field" *ngIf="needsBranch()">
            <label>شعبه <span class="req">(ضروری)</span></label>
            <select name="branch" [(ngModel)]="reg.branchId" required>
              <option [ngValue]="null">— انتخاب شعبه —</option>
              <option *ngFor="let b of branches()" [value]="b.id">{{ b.name }}</option>
            </select>
          </div>
          <button class="btn" style="width: 100%" [disabled]="busy() || (needsBranch() && !reg.branchId)">ثبت‌نام</button>
          <div class="login-switch">
            قبلاً ثبت‌نام کرده‌اید؟
            <a (click)="mode.set('login')">وارد شوید</a>
          </div>
        </form>

        <ng-container *ngIf="ssoAvailable() && mode() === 'login'">
          <div class="sso-divider"><span>یا</span></div>
          <button type="button" class="btn btn-sso" style="width: 100%" (click)="ssoLogin()">
            ورود با حساب نهضت (SSO)
          </button>
        </ng-container>
      </div>
    </div>
  `,
  styles: `
    .login-wrap {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(160deg, #10201a 0%, #1d3a2f 100%);
      padding: 20px;
    }
    .login-card {
      background: var(--lp-surface);
      border-radius: 14px;
      box-shadow: var(--lp-shadow);
      padding: 30px;
      width: 100%;
      max-width: 400px;
    }
    .login-logo {
      display: block;
      width: 76px;
      height: 76px;
      margin: 0 auto 10px;
      border-radius: 16px;
      object-fit: cover;
      box-shadow: var(--lp-shadow);
    }
    .login-brand {
      font-size: 28px;
      font-weight: 700;
      color: var(--lp-primary);
      text-align: center;
    }
    .login-sub {
      text-align: center;
      color: var(--lp-muted);
      font-size: 13px;
      margin-bottom: 22px;
    }
    .login-switch {
      margin-top: 16px;
      text-align: center;
      font-size: 13px;
      color: var(--lp-muted);
    }
    .req {
      color: #d33;
      font-size: 12px;
    }
    .sso-divider {
      display: flex;
      align-items: center;
      gap: 10px;
      margin: 18px 0 12px;
      color: var(--lp-muted);
      font-size: 12px;
    }
    .sso-divider::before,
    .sso-divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: rgba(0, 0, 0, 0.12);
    }
    .btn-sso {
      width: 100%;
      background: transparent;
      border: 1px solid var(--lp-primary, #333);
      color: var(--lp-primary, #333);
    }
  `
})
export class LoginComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly mode = signal<'login' | 'register'>('login');
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly branches = signal<{ id: number; name: string }[]>([]);
  readonly needsBranch = signal(true);

  readonly requestableRoles = REQUESTABLE_ROLES;
  readonly ssoAvailable = signal(false);

  phone = '';
  password = '';
  reg: RegisterPayload = { phone: '', name: '', password: '', requestedRole: 'coach', branchId: null };

  ngOnInit(): void {
    // پیام خطای بازگشتی از BFF: «#/login?error=...»
    const hash = window.location.hash || '';
    const queryAt = hash.indexOf('?');
    if (queryAt >= 0) {
      const ssoError = new URLSearchParams(hash.slice(queryAt + 1)).get('error');
      if (ssoError) this.error.set(ssoError);
    }
    this.auth.publicBranches().subscribe({
      next: (list) => this.branches.set(list ?? []),
      error: () => this.branches.set([])
    });
    this.auth.ssoStatus().subscribe({ next: (s) => this.ssoAvailable.set(!!s.enabled), error: () => this.ssoAvailable.set(false) });
    this.onRoleChange();
  }

  /** ورود با حساب متمرکز نهضت (otuh2) — ناوبری کامل به BFF بک‌اند. */
  ssoLogin(): void {
    this.auth.ssoLogin('/dashboard');
  }

  onRoleChange(): void {
    const role = this.reg.requestedRole ?? 'coach';
    this.needsBranch.set(BRANCH_REQUIRED_ROLES.includes(role));
    if (!this.needsBranch()) this.reg.branchId = null;
  }

  submit(): void {
    this.error.set(null);
    this.info.set(null);
    if (this.mode() === 'login') {
      // نرمال‌سازی: ارقام فارسی/عربی، جداکننده‌ها، «912...» و «+98...» → «0912...»
      const phone = normalizePhone(this.phone);
      if (!phone) {
        this.error.set('شماره تلفن را وارد کنید.');
        return;
      }
      this.phone = phone;
      this.busy.set(true);
      this.auth.login(phone, this.password.trim()).subscribe({
        next: () => this.router.navigate(['/dashboard']),
        error: (err) => {
          this.busy.set(false);
          this.error.set(this.message(err) ?? 'ورود ناموفق بود.');
        }
      });
    } else {
      if (!isValidMobile(this.reg.phone)) {
        this.error.set('شماره تلفن معتبر نیست؛ شمارهٔ همراه ۱۱ رقمی (مثل 09121110001) وارد کنید.');
        return;
      }
      this.reg.phone = normalizePhone(this.reg.phone);
      if (this.reg.nationalId) this.reg.nationalId = normalizePhone(this.reg.nationalId) || this.reg.nationalId.trim();
      this.busy.set(true);
      this.auth.register(this.reg).subscribe({
        next: () => {
          this.busy.set(false);
          this.mode.set('login');
          this.phone = this.reg.phone;
          this.error.set(null);
          this.info.set('ثبت‌نام شما با موفقیت انجام شد و در انتظار تأیید مسئول است.');
        },
        error: (err) => {
          this.busy.set(false);
          this.error.set(this.message(err) ?? 'ثبت‌نام ناموفق بود.');
        }
      });
    }
  }

  private message(err: unknown): string | null {
    const e = err as { status?: number; error?: { message?: string } };
    // خطای شبکه/سرور (بدون پاسخ HTTP) نباید «رمز اشتباه» به نظر برسد
    if (!e?.status || e.status === 0) {
      return 'ارتباط با سرور برقرار نشد. اتصال اینترنت یا در دسترس بودن سرور را بررسی کنید و دوباره تلاش کنید.';
    }
    return e.error?.message ?? null;
  }

  protected readonly roleLabel = roleLabel;
}
