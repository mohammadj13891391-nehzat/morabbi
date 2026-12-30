import { Component, Input } from '@angular/core';

/**
 * راهنمای کوچک «ℹ» کنار برچسب فرم‌ها.
 * با hover یا فوکوس کیبورد نمایش داده می‌شود (RTL، بدون کتابخانه).
 */
@Component({
  selector: 'app-help-tip',
  standalone: true,
  template: `
    @if (text) {
      <span class="tip" tabindex="0" aria-label="راهنما">
        <span class="icon" aria-hidden="true">؟</span>
        <span class="bubble" role="tooltip">{{ text }}</span>
      </span>
    }
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        vertical-align: middle;
      }
      .tip {
        position: relative;
        display: inline-flex;
        cursor: help;
        outline: none;
      }
      .icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: rgba(99, 102, 241, 0.12);
        color: #6366f1;
        font-size: 11px;
        font-weight: 700;
        line-height: 1;
      }
      .bubble {
        position: absolute;
        inset-inline-end: 0;
        bottom: 135%;
        z-index: 60;
        width: max-content;
        max-width: 280px;
        padding: 8px 10px;
        border-radius: 8px;
        background: #1f2937;
        color: #f9fafb;
        font-size: 12px;
        font-weight: 400;
        line-height: 1.8;
        text-align: right;
        direction: rtl;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
        opacity: 0;
        visibility: hidden;
        transform: translateY(4px);
        transition:
          opacity 0.15s ease,
          transform 0.15s ease;
        pointer-events: none;
        white-space: pre-line;
      }
      .tip:hover .bubble,
      .tip:focus .bubble,
      .tip:focus-visible .bubble {
        opacity: 1;
        visibility: visible;
        transform: translateY(0);
      }
      /* بازخورد #42/45/51/56: روی موبایل حباب absolute از لبهٔ آیکون تا ۲۸۰px باز می‌شد
         و از کادر/صفحه بیرون می‌رفت → در دستگاه لمسی به نوار ثابت پایین صفحه (داخل نما) منتقل شد. */
      @media (hover: none) {
        .bubble {
          position: fixed;
          inset-inline: 12px;
          bottom: 16px;
          width: auto;
          max-width: none;
        }
      }
    `,
  ],
})
export class HelpTipComponent {
  @Input() text = '';
}
