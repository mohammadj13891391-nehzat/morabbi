import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { SkeletonRowsComponent } from '../../shared/skeleton-rows.component';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { LessonPlan } from '../../core/models/morabbi.models';
import { formatDate as formatDateFn, parseJsonList } from '../../core/utils/labels';
import { toFaDigits } from '../../core/utils/jalali';

interface TreasuryCard {
  plan: LessonPlan;
  objectives: string[];
  expanded: boolean;
}

/**
 * گنجینۀ طرح‌ها (بازخورد #۷ — «طرح خوب بقیه را ببینم»):
 * الگوها را مدیر علامت می‌زند؛ مربی از روی الگو شروع می‌کند، از صفر نه.
 * تجربهٔ مربی خوب، سرمایهٔ همه است.
 */
@Component({
  selector: 'app-plan-treasury',
  imports: [CommonModule, SkeletonRowsComponent, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">گنجینۀ طرح‌ها <app-help-tip text="اینجا طرح‌هایی را می‌بینید که مدیران آن‌ها را «الگو» علامت زده‌اند. می‌توانید ساختار و محتوای هر الگو را ببینید و با دکمۀ «برداشت از این الگو»، طرح جدیدتان را رویش بسازید؛ از صفر شروع نکنید." /></h1>
      <p class="hint">طرح‌هایی که مدیران آن‌ها را «الگو» دانسته‌اند. بردارشان کن، خودت را رویش پیدا کن.</p>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>

    <app-skeleton-rows *ngIf="loading()" [rows]="4"></app-skeleton-rows>

    <div class="card empty" *ngIf="!loading() && cards().length === 0">
      هنوز طرحی به گنجینه نپیوسته. مربیان خوب اینجا ساخته می‌شوند — اولین الگو می‌تواند طرح تو باشد.
    </div>

    <div style="margin-top: 10px" *ngIf="!loading() && cards().length > 0">
      <app-help-tip text="⭐ یعنی طرح به تشخیص مدیر الگو شده است. در هر کارت سه کار می‌توانید بکنید: «📄 برداشت از این الگو» طرح کامل را در فرم طرح درس جدید پیش‌پر می‌کند تا رویش خودتان بنویسید؛ «جزئیات» (فقط برای مدیران و خودِ مربیِ طرح) صفحۀ کامل را باز می‌کند؛ «نگاهی به درون الگو» بخش‌های اصلی را همین‌جا نشان می‌دهد. هیچ‌کدام طرح اصلی مربی دیگر را تغییر نمی‌دهد." />
    </div>

    <div class="card ts-card" *ngFor="let c of cards()" style="margin-top: 14px">
      <div class="ts-head">
        <div>
          <h3 class="card-title" style="margin: 0">⭐ {{ c.plan.title }}</h3>
          <p class="hint" style="margin: 4px 0 0">
            {{ c.plan.instructor?.name ?? 'مربی' }}
            <span *ngIf="c.plan.branch?.name"> — حلقۀ «{{ c.plan.branch?.name }}»</span>
            · {{ formatDate(c.plan.createdAt) }}
            <span *ngIf="c.plan.grade"> · {{ c.plan.grade }}</span>
          </p>
        </div>
        <div class="ts-actions">
          <button type="button" class="btn btn-sm" (click)="useAsModel(c)">📄 برداشت از این الگو</button>
          <button *ngIf="canOpen(c)" type="button" class="btn btn-secondary btn-sm" (click)="open(c)">
            جزئیات
          </button>
        </div>
      </div>

      <p class="ts-note" *ngIf="c.plan.modelNote">«{{ c.plan.modelNote }}» — به تشخیص مدیر</p>
      <p class="ts-note" *ngIf="!c.plan.modelNote">به تشخیص مدیر، الگو شد.</p>

      <p *ngIf="c.objectives.length" class="ts-objs">
        <span class="ts-chip" *ngFor="let o of c.objectives.slice(0, 4)">{{ o }}</span>
        <span class="hint" *ngIf="c.objectives.length > 4">+{{ toFa(c.objectives.length - 4) }} هدف دیگر</span>
      </p>

      <button type="button" class="btn btn-secondary btn-sm" (click)="c.expanded = !c.expanded">
        {{ c.expanded ? 'بستن' : 'نگاهی به درون الگو' }}
      </button>
      <dl class="kv" *ngIf="c.expanded">
        <dt>موضوع</dt>
        <dd>{{ c.plan.subject || '—' }}</dd>
        <dt>هدف کلی</dt>
        <dd>{{ c.plan.generalObjective || '—' }}</dd>
        <dt>روش تدریس</dt>
        <dd>{{ c.plan.teachingMethod || '—' }}</dd>
        <dt>مراحل اجرا (ارائه)</dt>
        <dd>{{ c.plan.presentationPhase || '—' }}</dd>
        <dt>جمع‌بندی</dt>
        <dd>{{ c.plan.summaryPhase || '—' }}</dd>
        <dt>سؤالات ارزشیابی</dt>
        <dd>{{ c.plan.evaluationQuestions || '—' }}</dd>
      </dl>
    </div>
  `,
  styles: `
    .ts-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
    .ts-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .ts-note { margin: 10px 0 0; color: #6b4f00; font-size: 13px; }
    .ts-objs { margin: 10px 0; display: flex; gap: 6px; flex-wrap: wrap; }
    .ts-chip {
      background: var(--lp-info-bg);
      border: 1px solid var(--lp-border);
      color: var(--lp-info);
      border-radius: 999px;
      padding: 2px 10px;
      font-size: 12px;
    }
  `
})
export class PlanTreasuryComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly formatDate = formatDateFn;
  readonly toFa = toFaDigits;

  readonly cards = signal<TreasuryCard[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.auth.getPlanModels().subscribe({
      next: (list) => {
        this.cards.set(
          (list ?? []).map((plan) => ({ plan, objectives: parseJsonList(plan.objectives), expanded: false }))
        );
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('دریافت گنجینه ممکن نشد.');
      }
    });
  }

  /** جزئیات فقط وقتی باز می‌شود که کاربر واقعاً اجازهٔ خواندن طرح را داشته باشد */
  canOpen(c: TreasuryCard): boolean {
    const u = this.auth.user();
    return this.auth.isStaff() || (!!u && c.plan.instructorId === u.id);
  }

  open(c: TreasuryCard): void {
    this.router.navigate(['/lesson-plans', c.plan.id]);
  }

  useAsModel(c: TreasuryCard): void {
    sessionStorage.setItem('morabbi.plan.modelSeed', JSON.stringify(c.plan));
    this.router.navigate(['/lesson-plans/new']);
  }
}
