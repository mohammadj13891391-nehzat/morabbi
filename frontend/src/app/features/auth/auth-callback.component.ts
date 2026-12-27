import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-auth-callback',
  template: `
    <div class="callback-wrap">
      @if (error()) {
        <div class="callback-card">
          <div class="alert alert-error">{{ error() }}</div>
          <a class="btn" [href]="ssoLoginUrl">تلاش دوباره برای ورود</a>
        </div>
      } @else {
        <p class="callback-msg">در حال ورود...</p>
      }
    </div>
  `,
  styles: `
    .callback-wrap {
      min-height: 100vh;
      min-height: 100dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .callback-card {
      width: 100%;
      max-width: 400px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .callback-msg {
      color: var(--lp-muted);
    }
  `
})
export class AuthCallbackComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  readonly error = signal<string | null>(null);
  readonly ssoLoginUrl = `${environment.apiUrl}/api/auth/login`;

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token');
    const returnTo = this.route.snapshot.queryParamMap.get('returnTo');
    if (!token) {
      this.error.set('توکن ورود در آدرس پیدا نشد.');
      return;
    }

    this.auth.completeSsoLogin(token).subscribe({
      next: () => this.router.navigate([this.safeReturnTo(returnTo)]),
      error: () => {
        this.auth.logout();
        this.error.set('ورود ناموفق بود. لطفاً دوباره تلاش کنید.');
      }
    });
  }

  private safeReturnTo(value: string | null): string {
    return value && value.startsWith('/') && !value.startsWith('//') ? value : '/dashboard';
  }
}
