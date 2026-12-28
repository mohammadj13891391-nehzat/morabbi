import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-sso-login',
  template: `<p class="login-redirect">در حال انتقال به صفحه ورود سامانه...</p>`,
  styles: `
    .login-redirect {
      min-height: 100vh;
      min-height: 100dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--lp-muted);
    }
  `
})
export class SsoLoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  constructor() {
    if (this.auth.isAuthenticated() && this.auth.user()) {
      this.router.navigate(['/dashboard']);
      return;
    }
    window.location.replace(`${environment.apiUrl}/api/auth/login`);
  }
}
