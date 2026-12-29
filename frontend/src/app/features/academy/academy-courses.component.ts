import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { AcademyCourseSummary, AcademyCertification, MyAcademyResult } from '../../core/models/morabbi.models';
import { SkeletonRowsComponent } from '../../shared/skeleton-rows.component';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { academyGradeLabel, coachLevelLabel, formatDate as formatDateFn } from '../../core/utils/labels';
import { toFaDigits } from '../../core/utils/jalali';

/**
 * آکادمی مربی — صفحۀ مربی: دورۀ فعال با نوار پیشرفت هفتگی،
 * مدارک صادرشده و فهرست دوره‌های اعلام‌شده.
 */
@Component({
  selector: 'app-academy-courses',
  imports: [CommonModule, RouterLink, SkeletonRowsComponent, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">آکادمی مربی</h1>
      <p class="hint">
        دورۀ ۸ هفته‌ای «طرح‌درس‌نویسی و گزارش‌نویسی». تمرین هر هفته، همان کار واقعی شما در سامانه است؛
        کافی است طرح درس یا گزارش آن هفته را به دوره وصل کنید تا ارزیاب نمره بدهد.
      </p>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <app-skeleton-rows *ngIf="loading()" [rows]="3"></app-skeleton-rows>

    @if (me(); as m) {
      @if (m.enrollment) {
        <div class="card" style="margin-bottom: 16px">
          <div class="row">
            <h3 class="card-title" style="margin: 0">📗 دورۀ من: {{ m.enrollment.courseTitle }} <app-help-tip text="این کارت وضعیت فعلی دورۀ شما را نشان می‌دهد: سطح مربی، حد قبولی از ۱۱۵ نمره و نمرۀ نهایی. برچسب رنگی کنارش می‌گوید «در حال دوره» (زرد)، «مدرک گرفت» (سبز) یا «ناموفق» (قرمز)." /></h3>
            <span class="pill" [class]="statusClass(m.enrollment.status)">{{ statusLabel(m.enrollment.status) }}</span>
          </div>
          <p class="hint" style="margin-top: 6px">
            سطح شما: {{ levelLabel(m.enrollment.coachLevel) }}
            · حد قبولی: {{ fa(m.enrollment.passScore) }} از ۱۱۵
            @if (m.enrollment.finalScore != null) {
              · نمرۀ نهایی: {{ fa(m.enrollment.finalScore) }} ({{ gradeLabel(m.enrollment.grade) }})
            }
          </p>

          <app-help-tip text="این خانه‌ها ۸ هفتهٔ دوره‌اند. رنگ هر هفته وضعیت تمرین را می‌گوید: سبز = قبول، آبی = در صف بررسی ارزیاب، قرمز = برگشته (باید دوباره وصل کنید)، خاکستری = انجام نشده. با تکمیل هر هفته، جلوۀ دوره کامل‌تر می‌شود." />
          <div class="weeks">
            @for (w of m.enrollment.lessons; track w.id) {
              <div class="week" [class]="weekClass(w.submission?.status)">
                <span class="week-no">{{ fa(w.weekNo) }}</span>
                <span class="week-title">{{ w.title }}</span>
                <span class="week-state">{{ weekStateLabel(w.submission?.status, w.submission?.score) }}</span>
              </div>
            }
          </div>

          <a class="btn btn-primary btn-sm" [routerLink]="['/academy/course', m.enrollment.courseId]">ادامۀ دوره</a>
          <app-help-tip text="شما را به صفحۀ همان دوره می‌برد تا هفته‌ها را ببینید و تمرین هر هفته (طرح درس یا گزارش واقعی) را به آن وصل کنید." />
        </div>
      }

      @if (m.certifications.length) {
        <div class="card" style="margin-bottom: 16px">
          <h3 class="card-title">🎓 مدارک من <app-help-tip text="لیست مدارکی که پس از قبولی در دوره‌ها برای شما صادر شده است؛ شمارهٔ مدرک، رتبه (مقبول/خوب/عالی/ممتاز)، نمرۀ نهایی و اجزای آن (نمرۀ پایه + پاداش) و تاریخ صدور را اینجا می‌بینید." /></h3>
          @for (c of m.certifications; track c.id) {
            <div class="cert">
              <strong>{{ c.certificateNo }}</strong>
              <span>{{ gradeLabel(c.grade) }} — نمرۀ {{ fa(c.finalScore) }}</span>
              <span class="hint">({{ fa(c.baseScore) }} + {{ fa(c.bonusPoints) }} پاداش) · {{ formatDate(c.issuedAt) }}</span>
            </div>
          }
        </div>
      }
    }

    <h3 class="card-title" *ngIf="!loading()">دوره‌ها <app-help-tip text="فهرست دوره‌های اعلام‌شده آکادمی. دکمۀ هر کارت اگر در آن دوره ثبت‌نام باشید «ورود به دوره» است و شما را به صفحۀ هفته‌ها می‌برد؛ اگر نباشید «مشاهده» است و فقط توضیح دوره را می‌بینید (ثبت‌نام با مسئول شعبه است)." /></h3>
    <div class="card empty" *ngIf="!loading() && courses().length === 0">هنوز دورۀ عمومی‌ای اعلام نشده است.</div>
    <div class="card course-card" *ngFor="let c of courses(); track c.id">
      <div class="row">
        <div>
          <h4 style="margin: 0">{{ c.title }}</h4>
          <p class="hint" style="margin: 4px 0 0">
            {{ fa(c.lessonCount) }} هفته · حد قبولی {{ fa(c.passScore) }}
            @if (c.startsAt) { · شروع: {{ formatDate(c.startsAt) }} }
          </p>
          <p class="hint" *ngIf="c.description">{{ c.description }}</p>
        </div>
        <div class="row" style="gap: 8px; align-items: center">
          <span class="pill" *ngIf="c.myEnrollment" [class]="statusClass(c.myEnrollment.status)">
            {{ statusLabel(c.myEnrollment.status) }}
          </span>
          <a class="btn btn-sm" [routerLink]="['/academy/course', c.id]">
            {{ c.myEnrollment ? 'ورود به دوره' : 'مشاهده' }}
          </a>
        </div>
      </div>
    </div>

    <p class="hint bonus" *ngIf="!loading()">
      پاداش‌ها: +{{ fa(5) }} اگر همه تمرینات به‌موقع باشد · +{{ fa(5) }} اگر هیچ تمرینی بازنگردد ·
      +{{ fa(5) }} اگر پروژۀ پایانی ۹۰+ شود. رتبه‌ها: مقبول ۸۰ · خوب ۹۰ · عالی ۱۰۰ · ممتاز ۱۱۰.
    </p>
  `,
  styles: `
    .row { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .course-card { margin-bottom: 12px; }
    .bonus { margin-top: 14px; }
    .weeks { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; margin: 12px 0; }
    .week {
      display: flex; align-items: center; gap: 8px; padding: 8px 10px;
      border-radius: 10px; border: 1px solid var(--lp-border); background: var(--lp-surface-2); font-size: 13px;
    }
    .week.passed { border-color: #86efac; background: #f0fdf4; }
    .week.rejected { border-color: #fca5a5; background: #fef2f2; }
    .week.submitted { border-color: #93c5fd; background: var(--lp-info-bg); }
    .week-no {
      flex: 0 0 24px; height: 24px; border-radius: 50%; background: #1e293b; color: #fff;
      display: inline-flex; align-items: center; justify-content: center; font-size: 12px;
    }
    .week-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .week-state { font-size: 11px; opacity: .75; }
    .cert { display: flex; gap: 10px; flex-wrap: wrap; align-items: baseline; padding: 6px 0; border-bottom: 1px dashed #e2e8f0; font-size: 13px; }
    .cert:last-child { border-bottom: 0; }
    .pill { border-radius: 999px; padding: 2px 10px; font-size: 12px; background: #e2e8f0; }
    .pill.ok { background: #dcfce7; color: #166534; }
    .pill.warn { background: #fef9c3; color: #854d0e; }
    .pill.bad { background: #fee2e2; color: #991b1b; }
  `
})
export class AcademyCoursesComponent implements OnInit {
  private readonly auth = inject(AuthService);
  readonly formatDate = formatDateFn;
  readonly fa = toFaDigits;
  readonly gradeLabel = academyGradeLabel;
  readonly levelLabel = coachLevelLabel;

  readonly courses = signal<AcademyCourseSummary[]>([]);
  readonly me = signal<MyAcademyResult | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    let pending = 2;
    const done = () => {
      if (--pending === 0) this.loading.set(false);
    };
    this.auth.academyCourses().subscribe({
      next: (list) => {
        this.courses.set(list ?? []);
        done();
      },
      error: () => {
        this.error.set('دریافت دوره‌ها ممکن نشد.');
        done();
      }
    });
    this.auth.myAcademy().subscribe({
      next: (m) => {
        this.me.set(m);
        done();
      },
      error: () => done()
    });
  }

  statusLabel(s: string): string {
    return s === 'active' ? 'در حال دوره' : s === 'completed' ? 'مدرک گرفت' : s === 'failed' ? 'ناموفق' : s;
  }

  statusClass(s: string): string {
    return s === 'active' ? 'warn' : s === 'completed' ? 'ok' : s === 'failed' ? 'bad' : '';
  }

  weekStateLabel(status: string | undefined, score: number | null | undefined): string {
    if (!status || status === 'open') return 'انجام نشده';
    if (status === 'submitted') return 'در صف بررسی';
    if (status === 'passed') return score != null ? `قبول · ${toFaDigits(score)}` : 'قبول';
    return 'بازگشت';
  }

  weekClass(status: string | undefined): string {
    return status === 'passed' ? 'passed' : status === 'rejected' ? 'rejected' : status === 'submitted' ? 'submitted' : '';
  }
}
