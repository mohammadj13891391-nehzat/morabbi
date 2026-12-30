import { CommonModule } from '@angular/common';
import { Component, effect, ElementRef, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { FeedbackUiService } from '../../core/services/feedback-ui.service';
import { FEEDBACK_CATEGORY_LABELS } from '../../core/utils/labels';
import { HelpTipComponent } from '../../shared/help-tip.component';

/**
 * ویجت شناور بازخورد در همۀ صفحه‌ها (از جمله صفحهٔ ورود):
 * دستهٔ چیپ، دیکتهٔ صوتی، پیوست تصویر، پیش‌پرکردن از پیام خطا یا فرم،
 * و نشان پاسخ تازهٔ مدیر.
 */
@Component({
  selector: 'app-feedback-widget',
  imports: [CommonModule, FormsModule, RouterLink, HelpTipComponent],
  template: `
    <!-- حباب راهنما: فقط نمایش داده می‌شود (pointer-events: none) تا هیچ دکمه‌ای زیر آن کلیک‌ناپذیر نشود -->
    <div class="fb-nudge" *ngIf="ui.nudge() && !open()">
      {{ ui.nudge() }}
    </div>

    <button class="fb-fab" type="button" (click)="toggle()" [class.open]="open()" title="ارسال بازخورد">
      <span>{{ open() ? '❌' : '📮' }}</span>
      <span class="fb-fab-label">{{ open() ? 'بستن' : 'بازخورد' }}</span>
      <span class="fb-badge" *ngIf="unread() > 0 && !open()">{{ unread() }}</span>
    </button>
    <app-help-tip text="اینجا بازخورد بنویسید؛ عدد قرمز یعنی پاسخ تازهٔ مدیر را هنوز نخوانده‌اید." />

    <div class="fb-panel" *ngIf="open()">
      <div class="fb-head">
        <strong>بازخورد به مدیر سامانه <app-help-tip text="پیام شما مستقیم به مدیران مورابی می‌رسد و وضعیت رسیدگی‌اش را در صفحۀ بازخورد دنبال کنید."></app-help-tip></strong>
        <span class="fb-sub">هر مشکلی دیدید یا ایده‌ای داشتید، همین‌جا بنویسید.</span>
      </div>

      <div class="fb-body">
        <div class="fb-field">
          <span>دسته <app-help-tip text="یکی از چیپ‌ها را انتخاب کنید تا بدانیم بازخوردتان باگ است، ایده یا…, این‌طور زودتر به دست مسؤول درست می‌رسد."></app-help-tip></span>
          <div class="fb-chips">
            <button
              type="button"
              class="fb-chip"
              *ngFor="let c of categories"
              [class.active]="category === c.value"
              (click)="category = c.value"
            >
              {{ c.label }}
            </button>
          </div>
        </div>

        <label class="fb-field">
          <span>متن بازخورد <app-help-tip text="مشکل یا پیشنهادتان را ساده و مشخص بنویسید؛ کجا بود و چه شد کافی است (حداکثر ۴۰۰۰ کاراکتر)."></app-help-tip></span>
          <textarea
            #fbMessage
            name="fbMessage"
            rows="4"
            maxlength="4000"
            [(ngModel)]="message"
            [class.fb-invalid]="emptyFlash()"
            placeholder="مثلاً: در صفحۀ گزارش‌ها، دکمۀ ذخیره کار نمی‌کند…"
          ></textarea>
        </label>

        <div class="fb-mic-row" *ngIf="voiceSupported">
          <button class="fb-mini-btn" type="button" [disabled]="listening()" (click)="startVoice()">
            {{ listening() ? 'در حال شنیدن…' : '🎙 دیکتهٔ صوتی' }}
          </button>
          <app-help-tip text="شروع می‌کند به شنیدن صدایتان و گفتۀ شما را به متن بازخورد اضافه می‌کند." />
          <span class="fb-hint">با میکروفن می‌توانید بازخورد را بگویید.</span>
        </div>

        <label class="fb-field" *ngIf="!auth.isAuthenticated()">
          <span>راه تماس (اختیاری) <app-help-tip text="شماره یا ایمیل خود را بنویسید تا مدیر بتواند پاسخ دهد؛ اگر وارد نشده‌اید بازخورد شما بی‌نام می‌ماند."></app-help-tip></span>
          <input name="fbContact" [(ngModel)]="contact" placeholder="شماره یا ایمیل برای پاسخ" />
        </label>

        <label class="fb-field" *ngIf="auth.isAuthenticated()">
          <span>تصویر پیوست (اختیاری، حداکثر ۲ مگابایت) <app-help-tip text="از صفحه‌ای که مشکل دارد اسکرین‌شات بگیرید و اینجا ضمیمه کنید؛ فهمیدن باگ را خیلی سریع‌تر می‌کند."></app-help-tip></span>
          <input type="file" accept="image/png,image/jpeg,image/webp" (change)="onFile($event)" />
        </label>

        <div class="fb-error-context" *ngIf="ui.lastError() as le">
          <span>آخرین خطا: {{ le }}</span>
          <button class="fb-mini-btn" type="button" (click)="reportLastError()">گزارش این مشکل</button>
          <app-help-tip text="متن خطا را داخل کادر بازخورد می‌گذارد تا فقط توضیح تکمیلی‌تان را بنویسید و ارسال کنید." />
        </div>

        <div class="fb-error" *ngIf="error()">{{ error() }}</div>
        <div class="fb-ok" *ngIf="info()">{{ info() }}</div>

        <div class="fb-actions">
          <button class="btn btn-sm" type="button" [disabled]="busy()" (click)="submit()">
            {{ busy() ? 'در حال ارسال…' : 'ارسال بازخورد' }}
          </button>
          <app-help-tip text="بازخورد را با دسته، تصویر و صفحۀ فعلی برای مدیر می‌فرستد و پیام «ثبت شد» را نشان می‌دهد." />
          <a *ngIf="auth.isAuthenticated()" class="fb-link" routerLink="/feedback" (click)="ui.close()">
            پیگیری بازخوردها
          </a>
          <app-help-tip text="صفحۀ کامل بازخورد را باز می‌کند؛ وضعیت رسیدگی، پاسخ مدیر و بازخوردهای خودتان آنجاست." />
        </div>
      </div>
    </div>
  `,
  styles: `
    .fb-fab {
      position: fixed;
      left: 18px;
      bottom: 18px;
      /* عمداً زیر مودال‌ها (done-overlay:60 / shot-overlay:1300) تا روی کارت «ثبت شد» و نمایش تصویر نیفتد */
      z-index: 40;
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
    .fb-badge {
      background: #dc2626;
      color: #fff;
      border-radius: 999px;
      font-size: 11px;
      line-height: 1;
      padding: 3px 6px;
    }
    .fb-nudge {
      position: fixed;
      left: 18px;
      bottom: 66px;
      z-index: 41;
      max-width: 260px;
      background: #1f2937;
      color: #fff;
      font-size: 12px;
      line-height: 1.6;
      border-radius: 10px;
      padding: 8px 10px;
      pointer-events: none; /* راهنمای غیرمزاحم — روی دکمه‌ها را نمی‌گیرد */
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
    }
    .fb-nudge::after {
      content: '';
      position: absolute;
      bottom: -6px;
      left: 22px;
      border-width: 6px 6px 0 6px;
      border-style: solid;
      border-color: var(--lp-text) transparent transparent transparent;
    }
    .fb-panel {
      position: fixed;
      left: 18px;
      bottom: 70px;
      z-index: 39;
      width: min(400px, calc(100vw - 36px));
      background: var(--lp-surface);
      color: var(--lp-text);
      border-radius: 14px;
      box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
      overflow: hidden;
      direction: rtl;
      max-height: calc(100vh - 110px);
      overflow-y: auto;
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
      color: var(--lp-muted);
    }
    .fb-field select,
    .fb-field textarea,
    .fb-field input {
      width: 100%;
      box-sizing: border-box;
      border: 1px solid var(--lp-border);
      border-radius: 8px;
      padding: 8px 10px;
      font: inherit;
      font-size: 13px;
      background: var(--lp-surface);
    }
    .fb-field textarea {
      resize: vertical;
    }
    .fb-field textarea.fb-invalid {
      border-color: #ef4444;
      background: #fef2f2;
      animation: fb-shake 0.35s ease-in-out;
    }
    @keyframes fb-shake {
      0%, 100% { transform: translateX(0); }
      20%, 60% { transform: translateX(-4px); }
      40%, 80% { transform: translateX(4px); }
    }
    .fb-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .fb-chip {
      border: 1px solid var(--lp-border);
      background: var(--lp-surface);
      color: var(--lp-muted);
      border-radius: 999px;
      padding: 4px 10px;
      font: inherit;
      font-size: 12px;
      cursor: pointer;
    }
    .fb-chip.active {
      background: var(--lp-primary, #1f6f5c);
      border-color: var(--lp-primary, #1f6f5c);
      color: #fff;
    }
    .fb-mic-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .fb-mini-btn {
      border: 1px solid var(--lp-border);
      background: var(--lp-surface-2);
      border-radius: 8px;
      padding: 4px 10px;
      font: inherit;
      font-size: 12px;
      cursor: pointer;
    }
    .fb-hint {
      font-size: 11px;
      color: var(--lp-muted);
    }
    .fb-error-context {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
      background: #fef2f2;
      border: 1px dashed #fca5a5;
      border-radius: 8px;
      padding: 6px 8px;
      font-size: 11px;
      color: #991b1b;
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
    /* موبایل: دکمه جمع‌وجورتر و چسبیده به گوشه، تا جای کمتری از ردیف دکمه‌ها را بگیرد */
    @media (max-width: 700px) {
      .fb-fab {
        left: 12px;
        bottom: 12px;
        padding: 9px 13px;
      }
      .fb-nudge {
        left: 12px;
        bottom: 60px;
        max-width: calc(100vw - 24px);
      }
      .fb-panel {
        left: 12px;
        bottom: 62px;
        width: calc(100vw - 24px);
      }
    }
  `
})
export class FeedbackWidgetComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  readonly ui = inject(FeedbackUiService);
  private readonly router = inject(Router);

  readonly categories = Object.entries(FEEDBACK_CATEGORY_LABELS).map(([value, label]) => ({ value, label }));
  readonly open = this.ui.open;
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly unread = signal(0);
  readonly listening = signal(false);
  /** فلش قرمز هنگام ارسال با متن خالی (بازخورد #38) */
  readonly emptyFlash = signal(false);
  readonly fbMessage = viewChild<ElementRef<HTMLTextAreaElement>>('fbMessage');
  readonly voiceSupported =
    typeof window !== 'undefined' &&
    !!((window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition);

  category = 'bug';
  message = '';
  contact = '';
  private screenshot: File | null = null;

  /** حباب پیشنهاد خیلی زود خودش پنهان می‌شود تا روی دکمه‌های پایین صفحه نماند. */
  private nudgeTimer?: number;
  private emptyFlashTimer?: number;

  constructor() {
    effect(() => {
      const p = this.ui.prefill();
      if (!p) return;
      if (p.message) this.message = p.message;
      if (p.category) this.category = p.category;
    });
    effect(() => {
      const text = this.ui.nudge();
      window.clearTimeout(this.nudgeTimer);
      if (!text) return;
      this.nudgeTimer = window.setTimeout(() => this.ui.nudge.set(null), 7000);
    });
  }

  ngOnDestroy(): void {
    window.clearTimeout(this.nudgeTimer);
    window.clearTimeout(this.emptyFlashTimer);
  }

  ngOnInit(): void {
    if (this.auth.isAuthenticated()) {
      this.auth.feedbackUnreadCount().subscribe({
        next: (r) => this.unread.set(r.unread),
        error: () => undefined
      });
    }
  }

  toggle(): void {
    if (this.open()) {
      this.ui.close();
      return;
    }
    this.error.set(null);
    this.info.set(null);
    this.ui.openWith();
    if (this.unread() > 0) {
      this.auth.markFeedbackSeen().subscribe({ next: () => this.unread.set(0), error: () => undefined });
    }
  }

  reportLastError(): void {
    const le = this.ui.lastError();
    if (le) {
      this.message = `مشکل: ${le}\nتوضیح: `;
      this.category = 'bug';
      // با بازخورد #38: مکان‌نما را به انتهای متن می‌بریم تا کاربر بتواند فوراً توضیحش را بنویسد.
      this.focusMessage(true);
    }
  }

  /** فوکوس روی فیلد متن؛ اگر cursorAtEnd=true، مکان‌نما به انتهای متن می‌رود. */
  private focusMessage(cursorAtEnd: boolean): void {
    const el = this.fbMessage()?.nativeElement;
    if (!el) return;
    el.focus();
    if (cursorAtEnd) {
      const end = el.value.length;
      el.setSelectionRange(end, end);
    }
  }

  /** هایلایت موقت قرمز فیلد متن هنگام ارسال خالی (بازخورد #38). */
  private flashEmptyMessage(): void {
    this.emptyFlash.set(true);
    window.clearTimeout(this.emptyFlashTimer);
    this.emptyFlashTimer = window.setTimeout(() => this.emptyFlash.set(false), 2600);
    this.focusMessage(false);
  }

  onFile(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    this.screenshot = input.files?.[0] ?? null;
  }

  startVoice(): void {
    const w = window as unknown as {
      SpeechRecognition?: new () => any;
      webkitSpeechRecognition?: new () => any;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = 'fa-IR';
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (e: any) => {
      const text = e.results?.[0]?.[0]?.transcript ?? '';
      this.message = (this.message + ' ' + text).trim();
      this.listening.set(false);
    };
    rec.onerror = () => this.listening.set(false);
    rec.onend = () => this.listening.set(false);
    this.listening.set(true);
    rec.start();
  }

  submit(): void {
    const message = this.message.trim();
    if (!message) {
      // با بازخورد #38: کاربر را مستقیم به فیلد متن هدایت می‌کنیم (فوکوس + هایلایت قرمز).
      this.error.set('لطفاً متن بازخورد را در کادر بالا بنویسید.');
      this.flashEmptyMessage();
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
        next: (created) => {
          this.message = '';
          if (this.screenshot) {
            const file = this.screenshot;
            this.screenshot = null;
            this.auth.uploadFeedbackScreenshot(created.id, file).subscribe({
              next: () => {
                this.busy.set(false);
                this.info.set('بازخورد و تصویر پیوست ثبت شد؛ ممنون.');
                setTimeout(() => this.ui.close(), 2200);
              },
              error: () => {
                this.busy.set(false);
                // با بازخورد موبایل ۱۴۰۵: پیام نصفه‌موفقیت نباید با استایل سبزِ «ثبت شد» دیده شود.
                this.error.set('بازخورد متنی ثبت شد؛ اما ارسال تصویر ناموفق بود — لطفاً دوباره امتحان کنید.');
                setTimeout(() => this.ui.close(), 3600);
              }
            });
            return;
          }
          this.busy.set(false);
          this.info.set('بازخورد شما ثبت شد؛ ممنون از همراهی.');
          setTimeout(() => this.ui.close(), 1800);
        },
        error: (err) => {
          this.busy.set(false);
          this.error.set(err?.error?.message ?? 'ارسال بازخورد ناموفق بود.');
        }
      });
  }
}
