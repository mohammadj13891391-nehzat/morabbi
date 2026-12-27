import { CommonModule } from '@angular/common';
import { Component, input } from '@angular/core';

/**
 * استخوان‌بندی بارگذاری (بازخورد #۷ — «صبر برای دیدن»):
 * لیست‌ها به‌جای «در حال بارگذاری…» خام، ساختار تخمین‌زده را زود نشان می‌دهند؛
 * کاربر می‌فهمد دارد بارگذاری می‌شود و دوباره کلیک نمی‌کند.
 */
@Component({
  selector: 'app-skeleton-rows',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="sk-wrap" aria-hidden="true">
      <div class="sk-row" *ngFor="let r of rowList(); trackBy: trackIdx">
        <div class="sk-line sk-title"></div>
        <div class="sk-line sk-chip"></div>
        <div class="sk-line sk-btn"></div>
      </div>
    </div>
  `,
  styles: [
    `
      @keyframes sk-pulse {
        0% { opacity: 1; }
        50% { opacity: 0.45; }
        100% { opacity: 1; }
      }
      .sk-wrap { display: flex; flex-direction: column; gap: 10px; padding: 4px 0; }
      .sk-row {
        display: flex;
        align-items: center;
        gap: 12px;
        background: var(--lp-surface);
        border: 1px solid #edf1f7;
        border-radius: 10px;
        padding: 12px 14px;
        animation: sk-pulse 1.4s ease-in-out infinite;
      }
      .sk-line { border-radius: 6px; background: var(--lp-surface-2); }
      .sk-title { height: 14px; flex: 1; max-width: 55%; }
      .sk-chip { height: 20px; width: 64px; }
      .sk-btn { height: 28px; width: 72px; }
    `
  ]
})
export class SkeletonRowsComponent {
  readonly rows = input(5);

  /** *ngFor به عدد نمی‌شود — آرایۀ اندیس می‌سازیم. */
  rowList(): number[] {
    return Array.from({ length: Math.max(1, this.rows()) }, (_, i) => i);
  }

  trackIdx(_i: number, v: number): number {
    return v;
  }
}
