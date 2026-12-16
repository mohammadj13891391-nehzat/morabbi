import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, tap } from 'rxjs';
import { AuthService } from '../services/api.service';
import { FeedbackUiService } from '../services/feedback-ui.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const feedbackUi = inject(FeedbackUiService);
  const token = auth.token;
  const isPublicPath = /\/api\/auth\/(local|register|sso-status)|\/api\/health|\/api\/branches\/public/.test(req.url);

  if (token && !isPublicPath) {
    req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }

  return next(req).pipe(
    tap({
      error: (err: unknown) => {
        const status = (err as { status?: number })?.status;
        if (status && status >= 400 && status !== 401) {
          const url = req.url.replace(/^https?:\/\/[^/]+/, '');
          feedbackUi.lastError.set(`خطای ${status} در ${url}`);
        }
        if (status === 401 && !isPublicPath) {
          auth.logout();
          router.navigate(['/login']);
        }
      }
    })
  );
};
