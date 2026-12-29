import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { ChartsResult, InstructorStat } from '../../core/models/morabbi.models';
import { AuthService } from '../../core/services/api.service';

/**
 * تحلیل‌ها — نمودار روند ماهانه، توزیع وضعیت، مقایسه مکتب، برترین‌ها + آمار مربی‌ها.
 * بدون کتابخانه نمودار: ستون‌های CSS (ponytail: chart lib اضافه نمی‌کنیم؛ سقف = کتابخانه اگر نیاز به تعامل پیشرفته شد).
 */
@Component({
  selector: 'app-analytics',
  imports: [CommonModule, HelpTipComponent],
  styles: [
    `
      .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; }
      .bars { display: flex; align-items: flex-end; gap: 6px; height: 160px; padding-top: 8px; }
      .bars .col { flex: 1; display: flex; flex-direction: column; justify-content: flex-end; height: 100%; }
      .bars .col .fill {
        background: linear-gradient(180deg, #4f46e5, #818cf8);
        border-radius: 4px 4px 0 0;
        min-height: 2px;
        position: relative;
      }
      .bars .col .lbl { font-size: 10px; text-align: center; color: var(--lp-muted, #64748b); margin-top: 4px; }
      .bars .col .val { font-size: 10px; text-align: center; color: var(--lp-muted, #64748b); }
      table { width: 100%; border-collapse: collapse; font-size: 13px; }
      th, td { padding: 8px 10px; text-align: right; border-bottom: 1px solid var(--lp-border, #e2e8f0); }
      th { color: var(--lp-muted, #64748b); font-weight: 600; }
      .status-row { display: flex; gap: 8px; flex-wrap: wrap; }
      .chip { padding: 6px 12px; border-radius: 8px; background: #eef2ff; color: #3730a3; font-size: 13px; }
      .weak { color: #dc2626; font-weight: 600; }
      .pct { display: inline-block; min-width: 42px; text-align: center; font-weight: 700; }
      .hbar { height: 8px; background: #e0e7ff; border-radius: 4px; overflow: hidden; margin-top: 4px; }
      .hbar > i { display: block; height: 100%; background: #4f46e5; }
    `,
  ],
  template: `
    <div class="page-header">
      <h2>📊 تحلیل‌ها</h2>
      <div class="sub">روند، توزیع وضعیت، مقایسه مکتب‌ها و آمار مربی‌ها</div>
    </div>

    <div *ngIf="error()" class="alert alert-error" style="margin-bottom: 14px">{{ error() }}</div>

    <div class="grid">
      <div class="card">
        <h3 class="card-title">روند ماهانه <app-help-tip text="ارتفاع هر ستون تعداد کل کارهای ثبت‌شده (طرح‌درس + گزارش) در آن ماه شمسی است. صعودی بودن روند یعنی فعالیت شعبه در حال بیشتر شدن است؛ افت ناگهانی می‌تواند هشداری برای پیگیری باشد." /></h3>
        <div class="bars" *ngIf="charts() && charts()!.monthlyTrend.length; else emptyTrend">
          <div class="col" *ngFor="let m of charts()!.monthlyTrend">
            <div class="val">{{ m.total }}</div>
            <div class="fill" [style.height.%]="barH(m.total)"></div>
            <div class="lbl">{{ m.month }}/{{ m.year }}</div>
          </div>
        </div>
        <ng-template #emptyTrend><div class="empty">داده‌ای برای نمودار نیست.</div></ng-template>
      </div>

      <div class="card">
        <h3 class="card-title">توزیع وضعیت <app-help-tip text="تعداد طرح‌درس‌ها/گزارش‌ها در هر مرحله از چرخۀ تأیید: «نرخشده» یعنی هنوز پیش‌نویس است، «ارسال‌شده» منتظر بررسی، «در بازبینی» ارزیاب مشغول آن است، «تأییدشده» نهایی شده و «بازگردانده» برای اصلاح برگشته. زیاد بودن بازگردانده = نیاز به راهنمایی بیشتر مربی‌ها." /></h3>
        <div class="status-row" *ngIf="charts()">
          <div class="chip">نرخشده: {{ charts()!.statusDistribution.draft }}</div>
          <div class="chip">ارسال‌شده: {{ charts()!.statusDistribution.submitted }}</div>
          <div class="chip">در بازبینی: {{ charts()!.statusDistribution.underReview }}</div>
          <div class="chip">تأییدشده: {{ charts()!.statusDistribution.approved }}</div>
          <div class="chip">بازگردانده: {{ charts()!.statusDistribution.returned }}</div>
        </div>
        <h3 class="card-title" style="margin-top: 18px">مقایسه مکتب‌ها <app-help-tip text="درآمد هر مکتب/حلقه در دو ستون: تعداد گزارش و تعداد طرح‌درسی که آن مکتب تولید کرده. مقایسهٔ این اعداد با هم نشان می‌دهد کدام مکتب فعال‌تر است و کدام نیاز به پیگیری دارد." /></h3>
        <table *ngIf="charts() && charts()!.maktabComparison.length">
          <thead><tr><th>مکتب</th><th>گزارش</th><th>طرح</th></tr></thead>
          <tbody>
            <tr *ngFor="let m of charts()!.maktabComparison">
              <td>{{ m.name }}</td><td>{{ m.reportCount }}</td><td>{{ m.planCount }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="card">
        <h3 class="card-title">🏆 برترین مربی‌ها <app-help-tip text="افراد بالای جدول بیشترین مجموع امتیاز را دارند؛ ستون امتیاز از فعالیت (طرح، گزارش، ارزیابی) و تشویق ساخته می‌شود و ستون تشویق تعداد قدردانی‌های رسمی‌ای است که دریافت کرده‌اند. برای قدردانی از افراد پایین‌جدول هم می‌توانید از بخش تشویق‌ها استفاده کنید." /></h3>
        <table *ngIf="charts() && charts()!.topPerformers.length">
          <thead><tr><th>نام</th><th>امتیاز</th><th>تشویق</th></tr></thead>
          <tbody>
            <tr *ngFor="let t of charts()!.topPerformers">
              <td>{{ t.name }}<div class="hint" style="margin:0">{{ t.role }}<ng-container *ngIf="t.branchName"> • {{ t.branchName }}</ng-container></div></td>
              <td>{{ t.totalPoints }}</td><td>{{ t.recognitionsCount }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="card" style="margin-top: 16px">
      <h3 class="card-title">آمار مربی‌ها <app-help-tip text="کارنامهٔ هر مربی: «گزارش» و «طرح» به شکل تأییدشده/کل نشان داده می‌شود تا کیفیت پایداری کار مشخص شود؛ «میانگین نمره» درصد ارزیابی‌های اوست (نوار پایینش مقایسهٔ چشمی را آسان می‌کند) و «امتیاز» مجموع امتیازاتش است. این بخش فقط برای نقش‌های مدیریتی نمایش داده می‌شود." /></h3>
      <table *ngIf="instructors().length">
        <thead>
          <tr>
            <th>مربی</th><th>گزارش</th><th>تأییدشده</th><th>طرح</th><th>میانگین نمره</th><th>امتیاز</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let s of instructors()">
            <td>{{ s.name }}<ng-container *ngIf="s.branchName"><div class="hint" style="margin:0">{{ s.branchName }}</div></ng-container></td>
            <td>{{ s.approvedReports }}/{{ s.totalReports }}</td>
            <td>{{ s.approvedPlans }}/{{ s.totalPlans }}</td>
            <td><ng-container *ngIf="s.averageEvaluationPercent !== null"><span class="pct">{{ s.averageEvaluationPercent | number:'1.0-0' }}٪</span><div class="hbar"><i [style.width.%]="s.averageEvaluationPercent"></i></div></ng-container><ng-container *ngIf="s.averageEvaluationPercent === null">—</ng-container></td>
            <td>{{ s.totalPoints }}</td>
          </tr>
        </tbody>
      </table>
      <div *ngIf="!instructors().length && !error()" class="empty">لیست مربی (فقط برای نقش‌های مدیریتی).</div>
    </div>
  `,
})
export class AnalyticsComponent {
  readonly auth = inject(AuthService);
  readonly charts = signal<ChartsResult | null>(null);
  readonly instructors = signal<InstructorStat[]>([]);
  readonly error = signal<string | null>(null);

  constructor() {
    this.auth.getAnalyticsCharts().subscribe({
      next: (c) => this.charts.set(c),
      error: (e) => this.error.set('دریافت نمودارها ناموفق بود: ' + (e?.error?.message ?? e?.message ?? ''))
    });
    this.auth.getAnalyticsInstructors().subscribe({
      next: (l) => this.instructors.set(l ?? []),
      error: () => { /* instructors is staff-only; 403 for other roles is fine */ }
    });
  }

  private maxTotal(): number {
    return Math.max(1, ...(this.charts()?.monthlyTrend ?? []).map((m) => m.total));
  }
  barH(total: number): number {
    return Math.round((total / this.maxTotal()) * 100);
  }
}
