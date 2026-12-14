import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { FEEDBACK_CATEGORY_LABELS } from '../../core/utils/labels';

/**
 * ویجت شناور بازخورد در همۀ صفحه‌ها (از جمله صفحهٔ ورود).
 * متن مشکل/ایده + دسته + راه تماس اختیاری (فقط وقتی وارد نشده‌ایم).
 */
@Component({
  selector: 'app-feedback-widget',
  imports: [CommonModule, FormsModule],
  template: `
    <button class="fb-fab" type="button" (click)="toggle()" [class.open]="open()" title="ارسال بازخورد">
      <span *ngIf="!open()">✉</span>
      <span *ngIf="open()">✕</span>
      <span class="fb-fab-label">{{ open() ? 'بستن' : 'بازخورد' }}</span>
    </button>

    <div class="fb-panel" *ngIf="open()">
      <div class="fb-head">
        <strong>بازخورد به مدیر سامانه</strong>
        <span class="fb-sub">هر مشکلی دیدید یا ایده‌ای داشتید، همین‌جا بنویسید.</span>
      </div>

      <div class="fb-body">
        <label class="fb-field">
          <span>دسته</span>
          <select name="fbCategory" [(ngModel)]="category">
            <option *ngFor="let c of categories" [value]="c.value">{{ c.label }}</option>
          </select>
        </label>

        <label class="fb-field">
          <span>متن بازخورد</span>
          <textarea
            name="fbMessage"
            rows="4"
            maxlength="4000"
            [(ngModel)]="message"
            placeholder="مثلاً: در صفحۀ گزارش‌ها، دکمۀ ذخیره کار نمی‌کند…"
          ></textarea>
        </label>

        <label class="fb-field" *ngIf="!auth.isAuthenticated()">
          <span>راه تماس (اختیاری)</span>
          <input name="fbContact" [(ngModel)]="contact" placeholder="شماره یا ایمیل برای پاسخ" />
        </label>

        <div class="fb-error" *ngIf="error()">{{ error() }}</div>
        <div class="fb-ok" *ngIf="info()">{{ info() }}</div>

        <div class="fb-actions">
          <button class="btn btn-sm" type="button" [disabled]="busy()" (click)="submit()">
            {{ busy() ? 'در حال ارسال…' : 'ارسال بازخورد' }}
          </button>
          <a *ngIf="auth.isAuthenticated()" class="fb-link" routerLink="/feedback" (click)="open.set(false)">
            پیگیری بازخوردها
          </a>
        </div>
      </div>
    </div>
  `,
  styles: `
    .fb-fab {
      position: fixed;
      left: 18px;
      bottom: 18px;
      z-index: 1200;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 16px;
      border: 0;
      border-radius: 999px;
      background: var(--lp-primary, #1f6f5c);
      color: #fff;
      font: inherit;
      cursor: pointer;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
    }
    .fb-fab.open {
      background: #6b7280;
    }
    .fb-fab-label {
      font-size: 13px;
    }
    .fb-panel {
      position: fixed;
      left: 18px;
      bottom: 70px;
      z-index: 1199;
      width: min(380px, calc(100vw - 36px));
      background: #fff;
      color: #1f2937;
      border-radius: 14px;
      box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
      overflow: hidden;
      direction: rtl;
    }
    .fb-head {
      padding: 14px 16px;
      background: var(--lp-primary, #1f6f5c);
      color: #fff;
    }
    .fb-head strong {
      display: block;
      font-size: 14px;
    }
    .fb-sub {
      display: block;
      margin-top: 4px;
      font-size: 12px;
      opacity: 0.9;
    }
    .fb-body {
      padding: 14px 16px 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .fb-field {
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-size: 12px;
      color: #374151;
    }
    .fb-field select,
    .fb-field textarea,
    .fb-field input {
      width: 100%;
      box-sizing: border-box;
      border: 1px solid #d1d5db;
      border-radius: 8px;
      padding: 8px 10px;
      font: inherit;
      font-size: 13px;
      background: #fff;
    }
    .fb-field textarea {
      resize: vertical;
    }
    .fb-error {
      color: #b91c1c;
      font-size: 12px;
    }
    .fb-ok {
      color: #047857;
      font-size: 12px;
    }
    .fb-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .fb-link {
      font-size: 12px;
      color: var(--lp-primary, #1f6f5c);
    }
  `
})
export class FeedbackWidgetComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly categories = Object.entries(FEEDBACK_CATEGORY_LABELS).map(([value, label]) => ({ value, label }));
  readonly open = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);

  category = 'bug';
  message = '';
  contact = '';

  toggle(): void {
    this.open.update((v) => !v);
    this.error.set(null);
    this.info.set(null);
  }

  submit(): void {
    const message = this.message.trim();
    if (!message) {
      this.error.set('لطفاً متن بازخورد را بنویسید.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    this.auth
      .submitFeedback({
        message,
        category: this.category,
        pageUrl: this.router.url,
        contact: this.auth.isAuthenticated() ? null : this.contact.trim() || null
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.info.set('بازخورد شما ثبت شد؛ ممنون از همراهی.');
          this.message = '';
          setTimeout(() => this.open.set(false), 1800);
        },
        error: (err) => {
          this.busy.set(false);
          this.error.set(err?.error?.message ?? 'ارسال بازخورد ناموفق بود.');
        }
      });
  }
}
