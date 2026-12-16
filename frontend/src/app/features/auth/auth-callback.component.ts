import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/services/api.service';

/**
 * مقصد بازگشت BFF پس از ورود SSO:
 * آدرس نهایی چیزی است شبیه «.../#/auth/callback?token=...&returnTo=...»
 * (hash-location؛ پس token در queryParams خودِ route خوانده می‌شود).
 */
@Component({
  selector: 'app-auth-callback',
  imports: [CommonModule],
  template: `
    <div class="cb-wrap">
      <div class="cb-card" *ngIf="!error()">
        <div class="cb-spinner"></div>
        <p>در حال تکمیل ورود…</p>
      </div>
      <div class="cb-card" *ngIf="error()">
        <p class="cb-error">{{ error() }}</p>
        <button class="cb-btn" (click)="backToLogin()">بازگشت به ورود</button>
      </div>
    </div>
  `,
  styles: `
    .cb-wrap { min-height: 100vh; display: flex; align-items: center; justify-content: center; }
    .cb-card {
      background: var(--lp-card, #fff); border-radius: 14px; padding: 34px 40px;
      text-align: center; box-shadow: 0 8px 30px rgba(0,0,0,.12); min-width: 280px;
    }
    .cb-spinner {
      width: 34px; height: 34px; margin: 0 auto 14px; border-radius: 50%;
      border: 3px solid rgba(0,0,0,.1); border-top-color: var(--lp-primary, #333);
      animation: cb-spin 0.9s linear infinite;
    }
    @keyframes cb-spin { to { transform: rotate(360deg); } }
    .cb-error { color: #c0392b; margin-bottom: 16px; }
    .cb-btn {
      background: var(--lp-primary, #333); color: #fff; border: 0; border-radius: 8px;
      padding: 9px 22px; cursor: pointer; font-family: inherit;
    }
  `
})
export class AuthCallbackComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const token = params.get('token');
    const rawReturn = params.get('returnTo') || '/dashboard';
    const returnTo = rawReturn.startsWith('/') && !rawReturn.startsWith('//') ? rawReturn : '/dashboard';

    if (!token) {
      this.error.set('توکن ورود در پاسخ سرور یافت نشد.');
      return;
    }

    // توکن را می‌گذاریم تا interceptor هنگام me() آن را ارسال کند.
    this.auth.adoptLocalToken(token);
    this.auth.me().subscribe({
      next: (user) => {
        this.auth.storeSession(token, user);
        // ناوبری با array-path تا با hash-location سازگار بماند.
        this.router.navigate([returnTo]);
      },
      error: () => {
        this.auth.dropLocalToken();
        this.error.set('اعتبارسنجی نشست ناموفق بود. دوباره وارد شوید.');
      }
    });
  }

  backToLogin(): void {
    this.router.navigate(['/login']);
  }
}
