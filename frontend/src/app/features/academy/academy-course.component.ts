import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { AcademyCourseDetail, AcademyLesson, DailyReport, LessonPlan } from '../../core/models/morabbi.models';
import { SkeletonRowsComponent } from '../../shared/skeleton-rows.component';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { formatDate as formatDateFn, statusLabel } from '../../core/utils/labels';
import { toFaDigits } from '../../core/utils/jalali';

/**
 * دورۀ آکادمی — نگاه مربی: هفته‌ها به‌ترتیب قفل‌شده‌اند (تمرین هفتهٔ n پس از قبول هفته‌های قبل معنا دارد،
 * ولی سخت‌گیری فنی نمی‌کنیم؛ مهلت هر هفته = شروع دوره + n×۷ روز).
 * تمرین = همان طرح درس/گزارش واقعی؛ اینجا فقط به هفته وصلش می‌کنید.
 */
@Component({
  selector: 'app-academy-course',
  imports: [CommonModule, FormsModule, RouterLink, SkeletonRowsComponent, HelpTipComponent],
  template: `
    <div class="page-header">
      <a routerLink="/academy" class="back">→ فهرست دوره‌ها</a>
      <app-help-tip text="به صفحۀ آکادمی برمی‌گردید و فهرست همهٔ دوره‌ها و مدارک خود را می‌بینید؛ چیزی اینجا پاک نمی‌شود." />
      <h1 class="page-title">{{ detail()?.course?.title ?? 'دورۀ آموزشی' }}</h1>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <app-skeleton-rows *ngIf="loading()" [rows]="4"></app-skeleton-rows>

    @if (detail(); as d) {
      <div class="card" style="margin-bottom: 14px">
        <p *ngIf="d.course.description">{{ d.course.description }}</p>
        <p class="hint" style="margin: 6px 0 0">
          {{ fa(d.lessons.length) }} هفته · حد قبولی {{ fa(d.course.passScore) }}
          @if (d.course.startsAt) { · شروع: {{ formatDate(d.course.startsAt) }} }
          <app-help-tip text="این کارت خلاصۀ دوره است: تعداد هفته‌ها، نمرۀ لازم برای قبولی و تاریخ شروع. هر خط «تکلیف» در هفته‌های پایین‌تر همان کاری است که باید به دوره وصل کنید." />
        </p>
        @if (d.course.bonusNote) {
          <p class="hint" style="margin: 4px 0 0">🎁 {{ d.course.bonusNote }}</p>
        }
        @if (!d.enrollment) {
          <div class="alert alert-info" style="margin-top: 10px">
            شما در این دوره ثبت‌نام نشده‌اید. ثبت‌نام با مسئول شعبه است — پس از ثبت، همین‌جا می‌توانید
            تمرین هر هفته را وصل کنید.
          </div>
        }
      </div>

      <p class="hint" style="margin: 0 0 10px">
        راهنمای هفته‌ها:
        <app-help-tip text="هر کارت یک هفته است؛ رنگ حاشبۀ سبز یعنی آن هفته قبول شده. برچسب‌ها: «✅ قبول» سبز، «در صف بررسی» زرد، «↩ بازگشت» قرمز (با دکمۀ «ارسال مجدد» تمرین اصلاحی را وصل کنید)، «انجام نشده» خاکستری. در هر هفته کافی است از کشو، طرح درس یا گزارش روزانۀ واقعی خودتان را انتخاب کنید و دکمۀ «وصل کردن به این هفته» را بزنید تا برای ارزیاب ارسال شود؛ متن اصلی روی سرور تغییر نمی‌کند، فقط به این هفته وصل می‌شود." />
      </p>
      @for (l of d.lessons; track l.id) {
        <div class="card lesson" [class.done]="l.submission?.status === 'passed'">
          <div class="l-head">
            <span class="l-week">هفتۀ {{ fa(l.weekNo) }}</span>
            <h3 style="margin: 0">{{ l.title }}</h3>
            <span class="pill" [class]="pillClass(l)">{{ stateLabel(l) }}</span>
          </div>

          @if (l.contentMd) {
            <pre class="l-content">{{ l.contentMd }}</pre>
          }
          @if (l.taskNote) {
            <p class="l-task">✍️ تکلیف: {{ l.taskNote }} ({{ l.exerciseType === 'REPORT' ? 'گزارش روزانۀ همان هفته' : 'طرح درس همان هفته' }})</p>
          }

          @if (l.submission && l.submission.status !== 'open') {
            <p class="hint" style="margin: 6px 0 0">
              @if (l.submission.score != null) { نمره: {{ fa(l.submission.score) }} · }
              @if (l.submission.reviewNote) { نظر ارزیاب: «{{ l.submission.reviewNote }}» }
              @if (l.submission.status === 'submitted') { در صف بررسی ارزیاب · ثبت: {{ formatDate(l.submission.submittedAt ?? '') }} }
            </p>
          }

          @if (d.enrollment && d.enrollment.status === 'active' && (!l.submission || l.submission.status === 'open' || l.submission.status === 'rejected')) {
            <div class="submit">
              <select [(ngModel)]="picked[l.id]">
                <option [ngValue]="null">— {{ l.exerciseType === 'REPORT' ? 'گزارش' : 'طرح درس' }} خود را انتخاب کنید —</option>
                @for (opt of options(l.exerciseType); track opt.id) {
                  <option [ngValue]="opt.id">{{ opt.label }} ({{ opt.status }})</option>
                }
              </select>
              <button
                type="button"
                class="btn btn-sm btn-primary"
                [disabled]="!picked[l.id] || busy[l.id]"
                (click)="submit(l)"
              >
                {{ l.submission?.status === 'rejected' ? 'ارسال مجدد' : 'وصل کردن به این هفته' }}
              </button>
            </div>
            <p class="hint" *ngIf="msg[l.id]">{{ msg[l.id] }}</p>
          }
        </div>
      }
    }
  `,
  styles: `
    .back { display: inline-block; font-size: 13px; opacity: .8; }
    .lesson { margin-bottom: 14px; }
    .lesson.done { border-right: 4px solid #22c55e; }
    .l-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .l-week {
      background: #1e293b; color: #fff; border-radius: 999px; padding: 2px 12px; font-size: 12px;
    }
    .l-content {
      white-space: pre-wrap; font-family: inherit; font-size: 13px; background: var(--lp-surface-2);
      border: 1px solid var(--lp-border); border-radius: 10px; padding: 10px 12px; margin: 10px 0 0;
    }
    .l-task { margin: 8px 0 0; font-size: 13px; }
    .submit { display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
    .submit select { flex: 1; min-width: 220px; }
    .pill { border-radius: 999px; padding: 2px 10px; font-size: 12px; background: #e2e8f0; margin-inline-start: auto; }
    .pill.ok { background: #dcfce7; color: #166534; }
    .pill.warn { background: #fef9c3; color: #854d0e; }
    .pill.bad { background: #fee2e2; color: #991b1b; }
  `
})
export class AcademyCourseComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  readonly formatDate = formatDateFn;
  readonly fa = toFaDigits;

  readonly detail = signal<AcademyCourseDetail | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly reports = signal<DailyReport[]>([]);
  readonly plans = signal<LessonPlan[]>([]);

  picked: Record<number, number | null> = {};
  busy: Record<number, boolean> = {};
  msg: Record<number, string> = {};

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.auth.academyCourse(id).subscribe({
      next: (d) => {
        this.detail.set(d);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('دوره پیدا نشد یا دسترسی ندارید.');
      }
    });
    this.auth.getReports().subscribe({ next: (r) => this.reports.set(r ?? []), error: () => {} });
    this.auth.getLessonPlans().subscribe({ next: (p) => this.plans.set(p ?? []), error: () => {} });
  }

  options(type: string): Array<{ id: number; label: string; status: string }> {
    if (type === 'REPORT') {
      return this.reports()
        .filter((r) => r.status !== 'DRAFT')
        .slice(0, 30)
        .map((r) => ({ id: r.id, label: r.subject || `گزارش ${toFaDigits(r.id)}`, status: statusLabel(r.status) }));
    }
    return this.plans()
      .filter((p) => p.status !== 'DRAFT')
      .slice(0, 30)
      .map((p) => ({ id: p.id, label: p.title || `طرح درس ${toFaDigits(p.id)}`, status: statusLabel(p.status) }));
  }

  stateLabel(l: AcademyLesson): string {
    const s = l.submission?.status;
    if (!s || s === 'open') return 'انجام نشده';
    if (s === 'submitted') return 'در صف بررسی';
    if (s === 'passed') return '✅ قبول';
    return '↩ بازگشت';
  }

  pillClass(l: AcademyLesson): string {
    const s = l.submission?.status;
    return s === 'passed' ? 'ok' : s === 'submitted' ? 'warn' : s === 'rejected' ? 'bad' : '';
  }

  submit(l: AcademyLesson): void {
    const targetId = this.picked[l.id];
    if (!targetId) return;
    this.busy[l.id] = true;
    this.msg[l.id] = '';
    this.auth.academySubmit(l.id, { targetType: l.exerciseType, targetId }).subscribe({
      next: (res) => {
        this.busy[l.id] = false;
        this.msg[l.id] = res.message;
        this.reload();
      },
      error: (e) => {
        this.busy[l.id] = false;
        this.msg[l.id] = e?.error?.message ?? 'اتصال تمرین ممکن نشد.';
      }
    });
  }

  private reload(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.auth.academyCourse(id).subscribe({ next: (d) => this.detail.set(d), error: () => {} });
  }
}
