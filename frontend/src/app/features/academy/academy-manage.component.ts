import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import {
  AcademyCourseSummary,
  AcademyEnrollmentRow,
  AcademyPendingSubmission,
  UserListItem
} from '../../core/models/morabbi.models';
import { academyGradeLabel, formatDate as formatDateFn, roleLabel } from '../../core/utils/labels';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { toFaDigits } from '../../core/utils/jalali';

/**
 * آکادمی مربی — پنل مدیریت/ارزیابی:
 * «بررسی» صف تمرینات، «ثبت‌نام» لیست شرکت‌کنندگان و صدور مدرک،
 * «دوره‌ها» ساخت دوره و هفته‌ها. مربی یار/مربی شدن هم از همین‌جا تعیین می‌شود.
 */
@Component({
  selector: 'app-academy-manage',
  imports: [CommonModule, FormsModule, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">مدیریت آکادمی</h1>
      <p class="hint">صف بررسی تمرینات، ثبت‌نام مربیان در دوره‌ها و صدور مدرک.</p>
    </div>

    <div class="tabs">
      <button type="button" class="tab" [class.on]="tab() === 'review'" (click)="tab.set('review')">
        بررسی تمرینات <span class="cnt" *ngIf="pending().length">{{ fa(pending().length) }}</span>
      </button>
      <button type="button" class="tab" [class.on]="tab() === 'enroll'" (click)="tab.set('enroll')">ثبت‌نام و مدارک</button>
      <button type="button" class="tab" [class.on]="tab() === 'courses'" (click)="tab.set('courses')">دوره‌ها</button>
      <app-help-tip text="سه تب این پنل: «بررسی تمرینات» صف تمرین‌های رسیده به ارزیاب، «ثبت‌نام و مدارک» افزودن مربیان به دوره و صدور مدرک، و «دوره‌ها» ساخت دوره و افزودن هفته‌هایش. عدد قرمز روی تب اول تعداد تمرین‌های در انتظار را نشان می‌دهد." />
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-info" *ngIf="flash()">{{ flash() }}</div>

    <!-- ===== صف بررسی ===== -->
    @if (tab() === 'review') {
      <p class="hint" style="margin: 0 0 10px">
        راهنمای صف بررسی:
        <app-help-tip text="هر کارت یک تمرین رسیدۀ مربی است. «✅ به‌موقع» یعنی پیش از مهلت ارسال شده، «↩ ارسال مجدد» یعنی قبلاً برگشته بود. در کادر «نمره» اگر لازم دیدید نمرۀ خودتان (۰ تا ۱۰۰) را وارد کنید — اگر خالی بماند نمرۀ ارزیابی سامانه ملاک است. در کادر «نظر» توضیح بدهید چرا قبول یا برگشت خورد (برای بازگشتادن تقریباً لازم است). دکمۀ «قبول» تمرین را تأیید و از صف خارج می‌کند، «بازگرداندن» آن را با نظر شما به مربی پس می‌دهد تا اصلاح و دوباره بفرستد، و «دیدن رکورد» خودِ طرح درس یا گزارش را در صفحۀ خودش باز می‌کند." />
      </p>
      <div class="card empty" *ngIf="!loading()">تمرینی در صف نیست.</div>
      <div class="card sub-row" *ngFor="let s of pending(); track s.id">
        <div class="row">
          <div>
            <strong>{{ s.userName }}</strong>
            <span class="hint"> · {{ s.branchName }} · {{ s.courseTitle }} — هفتۀ {{ fa(s.weekNo ?? 0) }} {{ s.lessonTitle }}</span>
            <p class="hint" style="margin: 4px 0 0">
              تمرین: {{ s.targetType === 'REPORT' ? 'گزارش' : 'طرح درس' }} «{{ s.targetTitle }}» ({{ s.targetStatus }})
              · ثبت: {{ formatDate(s.submittedAt ?? '') }}
              @if (s.onTime) { · ✅ به‌موقع } @if (!s.firstTryPassed) { · ↩ ارسال مجدد }
            </p>
          </div>
          <div class="score-box">
            @if (s.autoScore != null) {
              <span class="hint">نمرۀ ارزیابی: {{ fa(s.autoScore) }}</span>
            }
            <input
              type="number"
              min="0"
              max="100"
              placeholder="نمره (اختیاری)"
              [(ngModel)]="score[s.id]"
              style="width: 120px"
            />
            <input type="text" placeholder="نظر (برای بازگشت)" [(ngModel)]="note[s.id]" style="width: 180px" />
            <button type="button" class="btn btn-sm btn-primary" [disabled]="busy[s.id]" (click)="review(s, 'pass')">قبول</button>
            <button type="button" class="btn btn-sm btn-secondary" [disabled]="busy[s.id]" (click)="review(s, 'reject')">
              بازگرداندن
            </button>
            <button type="button" class="btn btn-sm btn-link" (click)="openTarget(s)">دیدن رکورد</button>
          </div>
        </div>
      </div>
    }

    <!-- ===== ثبت‌نام و مدارک ===== -->
    @if (tab() === 'enroll') {
      <div class="card" style="margin-bottom: 14px">
        <h3 class="card-title">ثبت‌نام گروهی <app-help-tip text="اینجا چند مربی را یک‌جا در یک دوره ثبت‌نام می‌کنید تا از همان هفتهٔ اول بتوانند تمرین وصل کنند؛ برای افراد فقط همین‌جا (یا توسط مسئول شعبه) ثبت‌نام ممکن است." /></h3>
        <div class="row">
          <select [(ngModel)]="enrollCourseId">
            <option [ngValue]="null">— دوره —</option>
            @for (c of courses(); track c.id) {
              <option [ngValue]="c.id">{{ c.title }} ({{ fa(c.lessonCount) }} هفته)</option>
            }
          </select>
          <app-help-tip text="اول دورۀ مقصد را از این کشو انتخاب کنید؛ فهرست، دوره‌های ساخته‌شدۀ آکادمی با تعداد هفته‌شان است." />
          <select multiple size="6" [(ngModel)]="enrollUserIds" style="flex: 1; min-width: 240px">
            @for (u of coaches(); track u.id) {
              <option [ngValue]="u.id">{{ u.name }} — {{ roleLabelFn(u.role) }}</option>
            }
          </select>
          <app-help-tip text="مربیان موجود را می‌بینید؛ با نگه‌داشتن Ctrl می‌توانید چند نفر را هم‌زمان انتخاب کنید." />
          <button type="button" class="btn btn-primary" [disabled]="!enrollCourseId || !enrollUserIds.length" (click)="enroll()">
            ثبت‌نام ({{ fa(enrollUserIds.length) }} نفر)
          </button>
          <app-help-tip text="با این دکمه همهٔ نفراتِ انتخاب‌شده در دورۀ بالا ثبت‌نام می‌شوند و در جدول زیر ظاهر می‌گردند؛ تا وقتی دوره یا نفری انتخاب نشده، دکمه غیرفعال است." />
        </div>
        <p class="hint">با Ctrl چند نفر را انتخاب کنید.</p>
      </div>

      <div class="card empty" *ngIf="!loading() && enrollments().length === 0">هنوز کسی ثبت‌نام نکرده است.</div>
      <p class="hint" style="margin: 0 0 6px" *ngIf="enrollments().length">
        راهنمای جدول:
        <app-help-tip text="هر ردیف یک مربی در یک دوره است: «پیشرفت» تعداد هفته‌های قبول‌شده از کل هفته‌ها، «میانگین» متوسط نمرۀ تمرینات. از کشو «سطح» می‌توانید کاربر را کارآموز/مربی‌یار/مربی کنید. در ستون وضعیت «آمادۀ مدرک» یعنی همهٔ شرط‌ها فراهم است؛ با دکمۀ «صدور مدرک» نمرۀ نهایی محاسبه، مدرک صادر و سطح کارآموز خودکار به مربی‌یار ارتقا می‌یابد." />
      </p>
      <table class="tbl" *ngIf="enrollments().length">
        <thead>
          <tr>
            <th>مربی</th>
            <th>دوره</th>
            <th>پیشرفت</th>
            <th>میانگین</th>
            <th>سطح</th>
            <th>وضعیت</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          @for (e of enrollments(); track e.id) {
            <tr>
              <td>{{ e.userName }}</td>
              <td>{{ e.courseTitle }}</td>
              <td>{{ fa(e.passedCount) }} / {{ fa(e.totalLessons) }}</td>
              <td>{{ e.avgScore != null ? fa(e.avgScore) : '—' }}</td>
              <td>
                <select [ngModel]="e.coachLevel ?? 'coach'" (ngModelChange)="setLevel(e, $event)" style="width: 110px">
                  <option value="trainee">کارآموز</option>
                  <option value="coach_assistant">مربی یار</option>
                  <option value="coach">مربی</option>
                </select>
              </td>
              <td>
                @if (e.status === 'active') {
                  {{ e.readyToCertify ? 'آمادۀ مدرک' : 'در حال دوره' }}
                } @else if (e.status === 'completed') {
                  🎓 {{ gradeLabel(e.grade) }} ({{ fa(e.finalScore ?? 0) }})
                } @else {
                  ناموفق ({{ fa(e.finalScore ?? 0) }})
                }
              </td>
              <td>
                <button
                  type="button"
                  class="btn btn-sm btn-primary"
                  *ngIf="e.readyToCertify"
                  [disabled]="busy['c' + e.id]"
                  (click)="certify(e)"
                >
                  صدور مدرک
                </button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    }

    <!-- ===== دوره‌ها ===== -->
    @if (tab() === 'courses') {
      <div class="card" style="margin-bottom: 14px">
        <h3 class="card-title">دورۀ جدید <app-help-tip text="یک دورۀ ۸ هفته‌ای بسازید؛ فعلاً پیش‌نویس است و فقط شما می‌بینید. بعد از ساخت، با دکمۀ «+ هفته» در کارت همان دوره هفته‌هایش را اضافه کنید و در پایان «انتشار» بزنید تا مربیان ببینندش." /></h3>
        <div class="grid">
          <input placeholder="عنوان دوره" [(ngModel)]="nc.title" />
          <app-help-tip text="نام کامل دوره را بنویسید؛ همین عنوان در صفحۀ مربیان نمایش داده می‌شود." />
          <input placeholder="توضیح کوتاه (اختیاری)" [(ngModel)]="nc.description" />
          <app-help-tip text="یک یا دو جمله دربارهٔ هدف و محتوای دوره بنویسید تا مربیان بدانند این دوره برای چیست." />
          <label class="hint">شروع: <input type="date" [(ngModel)]="nc.startsAt" /><app-help-tip text="تاریخ آغاز دوره را انتخاب کنید؛ مهلت هر هفته از همین تاریخ حساب می‌شود (شروع + شمارهٔ هفته × ۷ روز)." /></label>
          <label class="hint">حد قبولی: <input type="number" min="50" max="100" [(ngModel)]="nc.passScore" style="width: 70px" /><app-help-tip text="حداقل نمره‌ای که مربی برای گرفتن مدرک لازم دارد؛ عددی بین ۵۰ تا ۱۰۰ — پیش‌فرض ۸۰ مناسب است." /></label>
        </div>
        <button type="button" class="btn btn-primary btn-sm" style="margin-top: 10px" (click)="createCourse()">ساخت دوره (پیش‌نویس)</button>
        <app-help-tip text="دوره ساخته و به فهرست پایین اضافه می‌شود، ولی منتشر نمی‌شود؛ تا «انتشار» نزنید مربیان آن را نمی‌بینند." />
      </div>

      <p class="hint" style="margin: 0 0 8px">
        راهنمای کارت دوره‌ها:
        <app-help-tip text="برای هر دوره: «انتشار» آن را برای مربیان قابل‌مشاهده و قابل‌ثبت‌نام می‌کند؛ «پیش‌نویس» دوباره از دید مربیان پنهانش می‌کند؛ «+ هفته» فرم افزودن هفته را زیر همان کارت باز می‌کند (و با «بستن» می‌بندد)." />
      </p>
      <div class="card course-row" *ngFor="let c of courses(); track c.id">
        <div class="row">
          <div>
            <strong>{{ c.title }}</strong>
            <span class="pill">{{ c.status }}</span>
            <span class="hint"> · {{ fa(c.lessonCount) }} هفته · حد قبولی {{ fa(c.passScore) }}</span>
          </div>
          <div class="row" style="gap: 6px">
            <button type="button" class="btn btn-sm" *ngIf="c.status !== 'published'" (click)="setStatus(c, 'published')">انتشار</button>
            <button type="button" class="btn btn-sm btn-secondary" *ngIf="c.status === 'published'" (click)="setStatus(c, 'draft')">پیش‌نویس</button>
            <button type="button" class="btn btn-sm btn-secondary" (click)="adding.set(adding() === c.id ? null : c.id)">
              {{ adding() === c.id ? 'بستن' : '+ هفته' }}
            </button>
          </div>
        </div>
        @if (adding() === c.id) {
          <div class="grid" style="margin-top: 10px">
            <input type="number" min="1" placeholder="شمارۀ هفته" [(ngModel)]="nl.weekNo" style="width: 110px" />
            <input placeholder="عنوان هفته" [(ngModel)]="nl.title" />
            <select [(ngModel)]="nl.exerciseType">
              <option value="REPORT">تمرین: گزارش روزانه</option>
              <option value="LESSON_PLAN">تمرین: طرح درس</option>
            </select>
            <input placeholder="شرح تکلیف (اختیاری)" [(ngModel)]="nl.taskNote" />
            <textarea placeholder="متن درس این هفته (اختیاری)" rows="3" [(ngModel)]="nl.contentMd"></textarea>
            <button type="button" class="btn btn-sm btn-primary" (click)="addLesson(c)">افزودن هفته</button>
            <app-help-tip text="شمارۀ هفته (مثلاً ۱)، عنوان آن، نوع تمرین (گزارش روزانه یا طرح درس)، شرح تکلیف و متن درس را پر کنید و این دکمه را بزنید؛ هفته به همان دوره اضافه و شمارهٔ هفته بعدی خودکار آماده می‌شود. شرح تکلیف و متن درس اختیاری‌اند." />
          </div>
        }
      </div>
    }
  `,
  styles: `
    .tabs { display: flex; gap: 6px; margin-bottom: 14px; }
    .tab {
      border: 1px solid var(--lp-border); background: var(--lp-surface); border-radius: 999px; padding: 6px 16px;
      cursor: pointer; font-size: 13px; font-family: inherit;
    }
    .tab.on { background: #1e293b; color: #fff; border-color: #1e293b; }
    .cnt { background: #ef4444; color: #fff; border-radius: 999px; padding: 0 7px; font-size: 11px; margin-inline-start: 4px; }
    .sub-row { margin-bottom: 10px; }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .score-box { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px; align-items: center; }
    .grid textarea { grid-column: 1 / -1; }
    .course-row { margin-bottom: 10px; }
    .pill { border-radius: 999px; padding: 2px 10px; font-size: 12px; background: #e2e8f0; margin-inline-start: 8px; }
    .tbl { width: 100%; border-collapse: collapse; background: var(--lp-surface); border-radius: 12px; overflow: hidden; font-size: 13px; }
    .tbl th, .tbl td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: right; }
    .tbl th { background: var(--lp-surface-2); font-weight: 600; }
    .btn-link { background: none; border: 0; color: #2563eb; cursor: pointer; font-family: inherit; }
  `
})
export class AcademyManageComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly formatDate = formatDateFn;
  readonly fa = toFaDigits;
  readonly gradeLabel = academyGradeLabel;
  readonly roleLabelFn = roleLabel;

  readonly tab = signal<'review' | 'enroll' | 'courses'>('review');
  readonly pending = signal<AcademyPendingSubmission[]>([]);
  readonly enrollments = signal<AcademyEnrollmentRow[]>([]);
  readonly courses = signal<AcademyCourseSummary[]>([]);
  readonly coaches = signal<UserListItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly flash = signal<string | null>(null);
  readonly adding = signal<number | null>(null);

  score: Record<number, number | null> = {};
  note: Record<number, string> = {};
  busy: Record<string, boolean> = {};

  enrollCourseId: number | null = null;
  enrollUserIds: number[] = [];

  nc = { title: '', description: '', startsAt: '', passScore: 80 };
  nl = { weekNo: 1, title: '', exerciseType: 'REPORT', taskNote: '', contentMd: '' };

  ngOnInit(): void {
    this.refresh();
    this.auth.adminListUsers({ role: 'coach', pageSize: 200 }).subscribe({
      next: (r) => this.coaches.set(r.items ?? []),
      error: () => {}
    });
  }

  refresh(): void {
    let pending = 3;
    const done = () => {
      if (--pending === 0) this.loading.set(false);
    };
    this.auth.academyPendingSubmissions().subscribe({
      next: (l) => {
        this.pending.set(l ?? []);
        done();
      },
      error: () => done()
    });
    this.auth.academyEnrollments().subscribe({
      next: (l) => {
        this.enrollments.set(l ?? []);
        done();
      },
      error: () => done()
    });
    this.auth.academyCourses().subscribe({
      next: (l) => {
        this.courses.set(l ?? []);
        done();
      },
      error: () => done()
    });
  }

  review(s: AcademyPendingSubmission, decision: 'pass' | 'reject'): void {
    this.busy[s.id] = true;
    this.auth
      .academyReview(s.id, { decision, score: this.score[s.id] ?? null, note: this.note[s.id] || null })
      .subscribe({
        next: (res) => {
          this.busy[s.id] = false;
          this.flash.set(res.message);
          this.pending.update((l) => l.filter((x) => x.id !== s.id));
        },
        error: (e) => {
          this.busy[s.id] = false;
          this.error.set(e?.error?.message ?? 'بررسی ممکن نشد.');
        }
      });
  }

  openTarget(s: AcademyPendingSubmission): void {
    this.router.navigate(s.targetType === 'REPORT' ? ['/reports', s.targetId] : ['/lesson-plans', s.targetId]);
  }

  enroll(): void {
    if (!this.enrollCourseId || !this.enrollUserIds.length) return;
    this.auth.academyEnroll({ courseId: this.enrollCourseId, userIds: this.enrollUserIds }).subscribe({
      next: (res) => {
        this.flash.set(res.message);
        this.enrollUserIds = [];
        this.refresh();
      },
      error: (e) => this.error.set(e?.error?.message ?? 'ثبت‌نام ممکن نشد.')
    });
  }

  certify(e: AcademyEnrollmentRow): void {
    this.busy['c' + e.id] = true;
    this.auth.academyCertify(e.id).subscribe({
      next: (res) => {
        this.busy['c' + e.id] = false;
        this.flash.set(res.message + ' سطح کارآموز به مربی یار ارتقا یافت.');
        this.refresh();
      },
      error: (err) => {
        this.busy['c' + e.id] = false;
        this.error.set(err?.error?.message ?? 'صدور مدرک ممکن نشد.');
        this.refresh();
      }
    });
  }

  setLevel(e: AcademyEnrollmentRow, level: string): void {
    this.auth.academySetLevel(e.userId, level).subscribe({
      next: () => this.flash.set(`سطح ${e.userName} به «${this.levelName(level)}» تغییر کرد.`),
      error: (err) => this.error.set(err?.error?.message ?? 'تغییر سطح ممکن نشد.')
    });
  }

  private levelName(level: string): string {
    return level === 'trainee' ? 'کارآموز' : level === 'coach_assistant' ? 'مربی یار' : 'مربی';
  }

  createCourse(): void {
    if (!this.nc.title.trim()) {
      this.error.set('عنوان دوره لازم است.');
      return;
    }
    this.auth
      .createAcademyCourse({
        title: this.nc.title.trim(),
        description: this.nc.description || null,
        courseLevel: 1,
        passScore: this.nc.passScore || 80,
        startsAt: this.nc.startsAt ? new Date(this.nc.startsAt).toISOString() : null,
        bonusNote: null
      })
      .subscribe({
        next: () => {
          this.flash.set('دوره ساخته شد (پیش‌نویس) — هفته‌هایش را اضافه کنید سپس «انتشار» بزنید.');
          this.nc = { title: '', description: '', startsAt: '', passScore: 80 };
          this.refresh();
        },
        error: (e) => this.error.set(e?.error?.message ?? 'ساخت دوره ممکن نشد.')
      });
  }

  setStatus(c: AcademyCourseSummary, status: string): void {
    this.auth.updateAcademyCourse(c.id, { status }).subscribe({
      next: () => {
        this.flash.set(status === 'published' ? 'دوره منتشر شد — مربیان می‌بینندش.' : 'دوره به پیش‌نویس رفت.');
        this.refresh();
      },
      error: (e) => this.error.set(e?.error?.message ?? 'تغییر وضعیت ممکن نشد.')
    });
  }

  addLesson(c: AcademyCourseSummary): void {
    if (!this.nl.title.trim() || !this.nl.weekNo) {
      this.error.set('شمارۀ هفته و عنوان لازم است.');
      return;
    }
    this.auth
      .addAcademyLesson(c.id, {
        weekNo: this.nl.weekNo,
        title: this.nl.title.trim(),
        contentMd: this.nl.contentMd || null,
        exerciseType: this.nl.exerciseType,
        taskNote: this.nl.taskNote || null
      })
      .subscribe({
        next: () => {
          this.flash.set(`هفتۀ ${toFaDigits(this.nl.weekNo)} اضافه شد.`);
          this.nl = { weekNo: this.nl.weekNo + 1, title: '', exerciseType: this.nl.exerciseType, taskNote: '', contentMd: '' };
          this.refresh();
        },
        error: (e) => this.error.set(e?.error?.message ?? 'افزودن هفته ممکن نشد.')
      });
  }
}
