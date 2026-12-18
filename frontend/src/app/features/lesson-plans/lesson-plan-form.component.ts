import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { FeedbackUiService } from '../../core/services/feedback-ui.service';
import { extractDocText } from '../../core/utils/docx';
import { LESSON_PLAN_RULES, prefillFromText } from '../../core/utils/text-prefill';
import {
  BookSummary,
  Branch,
  CreateLessonPlanPayload,
  LessonPlan,
  TargetStatus
} from '../../core/models/morabbi.models';

interface PlanForm {
  branchId: number | null;
  title: string;
  subject: string;
  grade: string;
  sessionCount: string;
  generalObjective: string;
  objectives: string;
  behavioralObjectives: string;
  subHeadings: string;
  prerequisites: string;
  diagnosticEvaluation: string;
  preparationPhase: string;
  introductionPhase: string;
  presentationPhase: string;
  summaryPhase: string;
  evaluationPhase: string;
  supplementaryActivities: string;
  teachingMethod: string;
  teachingAids: string;
  evaluationQuestions: string;
  contentOutline: string;
  evaluationMethod: string;
  quranRefs: string;
  hadithRefs: string;
  sources: string;
  planType: string;
  approach: string;
  traineeCount: string;
  stagePresentation: string;
  stageThinking: string;
  stageDiscussion: string;
  stageReporting: string;
  groupEndurance: string;
  groupSemiSpeed: string;
  groupSpeed: string;
  evaluationSelf: string;
  status: string;
}

interface FieldDef {
  key: keyof PlanForm;
  label: string;
  ta?: boolean;
  /** در حالت ساده (بازخورد #۷) فقط فیلدهای core نمایش داده می‌شوند */
  core?: boolean;
}

interface SectionDef {
  title: string;
  fields: FieldDef[];
}

const SECTIONS: SectionDef[] = [
  {
    title: 'حوزه‌های عمومی',
    fields: [
      { key: 'generalObjective', label: 'هدف کلی', ta: true, core: true },
      { key: 'objectives', label: 'اهداف (با ویرگول جدا کنید)', core: true },
      { key: 'behavioralObjectives', label: 'اهداف رفتاری', ta: true },
      { key: 'subHeadings', label: 'زیرمباحث', ta: true },
      { key: 'prerequisites', label: 'پیش‌نیازها', ta: true },
      { key: 'diagnosticEvaluation', label: 'ارزیابی تشخیصی' }
    ]
  },
  {
    title: 'حوزه‌های اجرایی',
    fields: [
      { key: 'preparationPhase', label: 'مرحله آمادگی', ta: true },
      { key: 'introductionPhase', label: 'مرحله مقدمه‌سازی', ta: true },
      { key: 'presentationPhase', label: 'مرحله ارائه', ta: true, core: true },
      { key: 'summaryPhase', label: 'مرحله جمع‌بندی', ta: true, core: true },
      { key: 'evaluationPhase', label: 'مرحله ارزشیابی', ta: true },
      { key: 'supplementaryActivities', label: 'فعالیت‌های تکمیلی', ta: true }
    ]
  },
  {
    title: 'روش تدریس',
    fields: [
      { key: 'teachingMethod', label: 'روش تدریس', core: true },
      { key: 'teachingAids', label: 'وسایل کمک‌آموزشی' },
      { key: 'evaluationQuestions', label: 'سؤالات ارزشیابی', ta: true },
      { key: 'contentOutline', label: 'طرح محتوا', ta: true },
      { key: 'evaluationMethod', label: 'روش ارزشیابی' }
    ]
  },
  {
    title: 'منابع',
    fields: [
      { key: 'quranRefs', label: 'ارجاعات قرآنی (با ویرگول جدا کنید)' },
      { key: 'hadithRefs', label: 'ارجاعات حدیثی (با ویرگول جدا کنید)' },
      { key: 'sources', label: 'منابع (با ویرگول جدا کنید)', core: true }
    ]
  },
  {
    title: 'مراحل اجرا',
    fields: [
      { key: 'stagePresentation', label: 'ارائه', ta: true },
      { key: 'stageThinking', label: 'تفکر', ta: true },
      { key: 'stageDiscussion', label: 'بحث و گفت‌وگو', ta: true },
      { key: 'stageReporting', label: 'گزارش‌گیری', ta: true },
      { key: 'groupEndurance', label: 'گروهی — استقامت' },
      { key: 'groupSemiSpeed', label: 'گروهی — نیم‌سریع' },
      { key: 'groupSpeed', label: 'گروهی — سریع' },
      { key: 'evaluationSelf', label: 'ارزیابی خود', ta: true }
    ]
  }
];

const emptyForm = (): PlanForm => ({
  branchId: null,
  title: '',
  subject: '',
  grade: '',
  sessionCount: '1',
  generalObjective: '',
  objectives: '',
  behavioralObjectives: '',
  subHeadings: '',
  prerequisites: '',
  diagnosticEvaluation: '',
  preparationPhase: '',
  introductionPhase: '',
  presentationPhase: '',
  summaryPhase: '',
  evaluationPhase: '',
  supplementaryActivities: '',
  teachingMethod: '',
  teachingAids: '',
  evaluationQuestions: '',
  contentOutline: '',
  evaluationMethod: '',
  quranRefs: '',
  hadithRefs: '',
  sources: '',
  planType: 'biweekly',
  approach: '',
  traineeCount: '0',
  stagePresentation: '',
  stageThinking: '',
  stageDiscussion: '',
  stageReporting: '',
  groupEndurance: '',
  groupSemiSpeed: '',
  groupSpeed: '',
  evaluationSelf: '',
  status: 'DRAFT'
});

@Component({
  selector: 'app-lesson-plan-form',
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <h1 class="page-title">{{ editId() ? 'ویرایش طرح درس' : 'طرح درس جدید' }}</h1>
      <div style="display:flex;gap:8px;margin-top:6px">
        <button type="button" class="btn btn-secondary btn-sm" (click)="toggleSimple()">
          {{ simple() ? 'نمایش همهٔ بخش‌ها' : 'حالت ساده (فقط کادرهای اصلی)' }}
        </button>
      </div>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <form (ngSubmit)="submit()" *ngIf="ready(); else loading">
      <div class="card">
        <h3 class="card-title">مشخصات اصلی</h3>
        <div class="grid-2">
          <div class="field">
            <label>عنوان طرح *</label>
            <input name="title" [(ngModel)]="form.title" required />
          </div>
          <div class="field">
            <label>موضوع</label>
            <input name="subject" [(ngModel)]="form.subject" />
          </div>
        </div>
        <div style="display: flex; justify-content: flex-start; margin-top: 4px">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            [disabled]="aiBusy() || busy() || !form.subject.trim()"
            (click)="generateWithAi()"
          >
            {{ aiBusy() ? 'در حال تدوین با AI...' : 'تدوین خودکار با AI' }}
          </button>
          <small style="color: var(--lp-muted); margin-right: 10px">با موضوع بالا، فیلدهای خالی را پر می‌کند</small>
        </div>
        <div class="grid-2">
          <div class="field">
            <label>پایه / سطح</label>
            <input name="grade" [(ngModel)]="form.grade" />
          </div>
          <div class="field">
            <label>تعداد جلسات</label>
            <input name="sessionCount" type="number" min="1" [(ngModel)]="form.sessionCount" dir="ltr" />
          </div>
        </div>
        <div class="field" *ngIf="showBranch">
          <label>شعبه</label>
          <select name="branchId" [(ngModel)]="form.branchId">
            <option [ngValue]="null">انتخاب کنید</option>
            <option *ngFor="let b of branches()" [ngValue]="b.id">{{ b.name }}</option>
          </select>
        </div>
      </div>

      <!-- بازخورد #۷: واردکردن متن طرح درس از فایل ورد/متن و پیش‌پرکردن کادرها -->
      <div class="card" style="margin-top: 16px">
        <h3 class="card-title">واردکردن متن (فایل ورد یا متن آماده)</h3>
        <p class="import-hint">
          فایل <strong>.docx</strong> یا متن طرح درس را بدهید تا کادرهای خالی از روی تیترها
          (هدف کلی، ارائه، جمع‌بندی، منابع و…) پیش‌پر شود. کادرهای پرشده تغییر نمی‌کنند.
        </p>
        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center">
          <button type="button" class="btn btn-secondary btn-sm" [disabled]="importBusy()" (click)="fileInput.click()">
            {{ importBusy() ? 'در حال خواندن…' : '📂 انتخاب فایل ورد/متن' }}
          </button>
          <input #fileInput type="file" accept=".docx,.txt,.md" style="display:none" (change)="onDocxFile($event)" />
        </div>
        <div class="field" style="margin-top: 10px">
          <label>یا متن را همین‌جا بچسبانید</label>
          <textarea name="importText" rows="5" [(ngModel)]="importText" placeholder="مثلاً کل متن طرح درس را از فایل ورد کپی کنید…"></textarea>
          <button type="button" class="btn btn-sm" style="margin-top:6px" [disabled]="!importText.trim()" (click)="applyImportText()">
            پیش‌پرکردن از متن بالا
          </button>
        </div>
      </div>

      <div class="card" *ngIf="!simple()" style="margin-top: 16px">
        <h3 class="card-title">کتابخانهٔ آموزشی (مطابق حلقهٔ تربیتی شما)</h3>
        <p class="book-hint" *ngIf="userLoop()">
          حلقهٔ شما: <strong>{{ userLoop() }}</strong>
        </p>
        <div class="empty" *ngIf="!booksLoading() && books().length === 0">کتابی برای نمایش موجود نیست.</div>
        <div class="book-list" *ngFor="let b of books()">
          <div class="book-row">
            <div class="book-meta">
              <span class="book-title">{{ b.title }}</span>
              <span class="book-author" *ngIf="b.author"> — {{ b.author }}</span>
              <span class="book-loops" *ngIf="b.loops.length"> [{{ b.loops.join('، ') }}]</span>
            </div>
            <div class="book-actions">
              <button type="button" class="btn btn-secondary btn-sm" (click)="toggleBook(b)">
                {{ openBookId() === b.id ? 'بستن' : 'مشاهده محتوا' }}
              </button>
              <button type="button" class="btn btn-sm" (click)="addBookToSources(b)">افزودن به منابع</button>
            </div>
          </div>
          <div class="book-content" *ngIf="openBookId() === b.id && bookContents()[b.id]">
            {{ bookContents()[b.id] }}
          </div>
        </div>
      </div>

      <div class="card" *ngFor="let s of visibleSections()" style="margin-top: 16px">
        <h3 class="card-title">{{ s.title }}</h3>
        <div class="grid-2">
          <div class="field" *ngFor="let f of visibleFields(s)">
            <label>{{ f.label }}</label>
            <textarea *ngIf="f.ta" [name]="f.key" [(ngModel)]="form[f.key]"></textarea>
            <input *ngIf="!f.ta" [name]="f.key" [(ngModel)]="form[f.key]" />
          </div>
        </div>
      </div>

      <div class="card" *ngIf="!simple()" style="margin-top: 16px">
        <h3 class="card-title">سایر</h3>
        <div class="grid-2">
          <div class="field">
            <label>نوع طرح</label>
            <input name="planType" [(ngModel)]="form.planType" />
          </div>
          <div class="field">
            <label>رویکرد</label>
            <input name="approach" [(ngModel)]="form.approach" />
          </div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label>تعداد فراگیران</label>
            <input name="traineeCount" type="number" min="0" [(ngModel)]="form.traineeCount" dir="ltr" />
          </div>
          <div class="field">
            <label>وضعیت</label>
            <select name="status" [(ngModel)]="form.status">
              <option value="DRAFT">پیش‌نویس</option>
              <option value="SUBMITTED">ثبت‌شده</option>
            </select>
          </div>
        </div>
      </div>

      <div style="display: flex; gap: 10px; margin-top: 18px; justify-content: flex-end">
        <button type="button" class="btn btn-secondary" (click)="cancel()">انصراف</button>
        <button class="btn" [disabled]="busy()">{{ editId() ? 'ذخیره تغییرات' : 'ثبت طرح' }}</button>
      </div>
    </form>

    <ng-template #loading>
      <div class="card"><div class="empty">در حال بارگذاری...</div></div>
    </ng-template>
  `
})
export class LessonPlanFormComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly feedbackUi = inject(FeedbackUiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly sections = SECTIONS;
  readonly editId = signal<number | null>(null);
  readonly ready = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly branches = signal<Branch[]>([]);
  readonly showBranch = signal(false);
  readonly books = signal<BookSummary[]>([]);
  readonly booksLoading = signal(false);
  readonly openBookId = signal<number | null>(null);
  readonly bookContents = signal<Record<number, string>>({});
  readonly aiBusy = signal(false);
  readonly info = signal<string | null>(null);
  // بازخورد #۷: حالت ساده + واردکردن ورد/متن
  readonly simple = signal(localStorage.getItem('morabbi.plan.simple') === '1');
  readonly importBusy = signal(false);
  importText = '';
  form: PlanForm = emptyForm();

  toggleSimple(): void {
    const v = !this.simple();
    this.simple.set(v);
    localStorage.setItem('morabbi.plan.simple', v ? '1' : '0');
  }

  visibleSections(): SectionDef[] {
    if (!this.simple()) return this.sections;
    return this.sections.filter((s) => s.fields.some((f) => f.core));
  }

  visibleFields(s: SectionDef): FieldDef[] {
    return this.simple() ? s.fields.filter((f) => f.core) : s.fields;
  }

  /** فایل ورد/متن → متن → پیش‌پرکردن. */
  async onDocxFile(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.importBusy.set(true);
    this.error.set(null);
    this.info.set(null);
    try {
      const text = await extractDocText(file);
      this.importText = text;
      this.applyImportText(`فایل «${file.name}»`);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'خواندن فایل ممکن نشد.');
    } finally {
      this.importBusy.set(false);
    }
  }

  applyImportText(source = 'متن واردشده'): void {
    const fields = this.form as unknown as Record<string, string>;
    const res = prefillFromText(
      this.importText,
      LESSON_PLAN_RULES,
      (k) => fields[k] ?? '',
      (k, v) => {
        fields[k] = v;
      }
    );
    if (res.leftover && !fields.contentOutline.trim()) {
      fields.contentOutline = res.leftover;
      res.filled.push('طرح محتوا (متن بدون تیتر)');
    }
    if (res.filled.length === 0) {
      this.info.set(`${source}: فیلد خالیِ قابل‌پرکردنی یافت نشد (تیترهای آشنا در متن نبود).`);
      return;
    }
    const extra = res.skipped.length ? ` — ${res.skipped.length} کادر پر بود و دست‌نخورده ماند.` : '';
    this.info.set(`${source}: ${res.filled.length} کادر پر شد (${res.filled.join('، ')})${extra} پیش از ذخیره بررسی کنید.`);
    this.importText = '';
  }

  userLoop(): string | null {
    return this.auth.user()?.trainingLoop ?? null;
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    const id = idParam ? Number(idParam) : null;

    this.auth.getBranches().subscribe((b) => {
      this.branches.set(b);
      if (!this.editId() && this.auth.user()?.branchId) {
        this.form.branchId = this.auth.user()!.branchId;
      }
    });

    this.loadBooks();

    if (id) {
      this.editId.set(id);
      this.auth.getLessonPlan(id).subscribe({
        next: (p) => this.fillFromPlan(p),
        error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت طرح')
      });
    } else {
      this.ready.set(true);
    }
    this.showBranch.set(this.auth.isStaff());
  }

  cancel(): void {
    if (this.editId()) this.router.navigate(['/lesson-plans', this.editId()]);
    else this.router.navigate(['/lesson-plans']);
  }

  private loadBooks(): void {
    this.booksLoading.set(true);
    this.auth.getBooks().subscribe({
      next: (b) => {
        this.books.set(b);
        this.booksLoading.set(false);
      },
      error: () => this.booksLoading.set(false)
    });
  }

  toggleBook(b: BookSummary): void {
    if (this.openBookId() === b.id) {
      this.openBookId.set(null);
      return;
    }
    this.openBookId.set(b.id);
    if (this.bookContents()[b.id] === undefined) {
      this.auth.getBook(b.id).subscribe((d) => {
        this.bookContents.update((m) => ({ ...m, [b.id]: d.content }));
      });
    }
  }

  generateWithAi(): void {
    const subject = this.form.subject.trim();
    if (!subject) {
      this.error.set('برای تدوین با AI، موضوع را وارد کنید.');
      return;
    }
    this.aiBusy.set(true);
    this.info.set(null);
    this.error.set(null);
    this.auth.aiLessonPlan(subject, this.form.grade.trim() || null, Number(this.form.sessionCount) || 1).subscribe({
      next: (res) => {
        this.aiBusy.set(false);
        if (!res.plan) {
          this.error.set('AI طرحی به‌صورت ساختاریافته برنگرداند. دوباره تلاش کنید.');
          return;
        }
        const filled = this.applyAiPlan(res.plan);
        this.info.set(
          filled > 0 ? `${filled} فیلد با AI پر شد. پیش از ذخیره بررسی کنید.` : 'فیلد خالی برای پرکردن با AI یافت نشد.'
        );
      },
      error: (err) => {
        this.aiBusy.set(false);
        this.error.set(err?.error?.message ?? 'خطا در تدوین با AI');
      }
    });
  }

  private applyAiPlan(plan: Record<string, unknown>): number {
    let filled = 0;
    for (const key of Object.keys(plan) as (keyof PlanForm)[]) {
      const value = plan[key];
      if (value === null || value === undefined) continue;
      const text = Array.isArray(value)
        ? value
            .map((x) => String(x).trim())
            .filter((x) => x.length > 0)
            .join('، ')
        : String(value).trim();
      if (!text) continue;
      const current = this.form[key];
      if (typeof current === 'string' && current.trim() === '') {
        (this.form as unknown as Record<string, unknown>)[key] = text;
        filled++;
      }
    }
    return filled;
  }

  addBookToSources(b: BookSummary): void {
    const ref = b.author ? `${b.title} — ${b.author}` : b.title;
    const parts = this.form.sources
      .split(/،|,/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (!parts.some((p) => p === ref)) {
      parts.push(ref);
      this.form.sources = parts.join('، ');
    }
  }

  submit(): void {
    const f = this.form;
    const payload: CreateLessonPlanPayload = {
      title: f.title.trim(),
      subject: f.subject || null,
      grade: f.grade || null,
      sessionCount: Number(f.sessionCount) || 1,
      generalObjective: f.generalObjective || null,
      objectives: this.toRefs(f.objectives),
      behavioralObjectives: f.behavioralObjectives || null,
      subHeadings: f.subHeadings || null,
      prerequisites: f.prerequisites || null,
      diagnosticEvaluation: f.diagnosticEvaluation || null,
      preparationPhase: f.preparationPhase || null,
      introductionPhase: f.introductionPhase || null,
      presentationPhase: f.presentationPhase || null,
      summaryPhase: f.summaryPhase || null,
      evaluationPhase: f.evaluationPhase || null,
      supplementaryActivities: f.supplementaryActivities || null,
      teachingMethod: f.teachingMethod || null,
      teachingAids: f.teachingAids || null,
      evaluationQuestions: f.evaluationQuestions || null,
      contentOutline: f.contentOutline || null,
      evaluationMethod: f.evaluationMethod || null,
      quranRefs: this.toRefs(f.quranRefs),
      hadithRefs: this.toRefs(f.hadithRefs),
      sources: this.toRefs(f.sources),
      planType: f.planType || 'biweekly',
      approach: f.approach || null,
      traineeCount: Number(f.traineeCount) || 0,
      stagePresentation: f.stagePresentation || null,
      stageThinking: f.stageThinking || null,
      stageDiscussion: f.stageDiscussion || null,
      stageReporting: f.stageReporting || null,
      groupEndurance: f.groupEndurance || null,
      groupSemiSpeed: f.groupSemiSpeed || null,
      groupSpeed: f.groupSpeed || null,
      evaluationSelf: f.evaluationSelf || null,
      status: f.status as TargetStatus
    };
    if (this.showBranch()) {
      payload.branchId = f.branchId;
    }

    this.busy.set(true);
    this.error.set(null);
    const obs = this.editId()
      ? this.auth.updateLessonPlan(this.editId()!, payload)
      : this.auth.createLessonPlan(payload);
    obs.subscribe({
      next: (res) => {
        this.feedbackUi.nudgeWith('طرح درس ذخیره شد؛ چیزی کم یا مبهم بود؟', {
          message: 'بازخورد دربارهٔ فرم طرح درس: ',
          category: 'ux'
        });
        this.router.navigate(['/lesson-plans', res.lessonPlan.id]);
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(err?.error?.message ?? 'خطا در ذخیره طرح');
      }
    });
  }

  private fillFromPlan(p: LessonPlan): void {
    this.form = {
      branchId: p.branchId,
      title: p.title,
      subject: p.subject ?? '',
      grade: p.grade ?? '',
      sessionCount: String(p.sessionCount),
      generalObjective: p.generalObjective ?? '',
      objectives: this.toCsv(p.objectives),
      behavioralObjectives: p.behavioralObjectives ?? '',
      subHeadings: p.subHeadings ?? '',
      prerequisites: p.prerequisites ?? '',
      diagnosticEvaluation: p.diagnosticEvaluation ?? '',
      preparationPhase: p.preparationPhase ?? '',
      introductionPhase: p.introductionPhase ?? '',
      presentationPhase: p.presentationPhase ?? '',
      summaryPhase: p.summaryPhase ?? '',
      evaluationPhase: p.evaluationPhase ?? '',
      supplementaryActivities: p.supplementaryActivities ?? '',
      teachingMethod: p.teachingMethod ?? '',
      teachingAids: p.teachingAids ?? '',
      evaluationQuestions: p.evaluationQuestions ?? '',
      contentOutline: p.contentOutline ?? '',
      evaluationMethod: p.evaluationMethod ?? '',
      quranRefs: this.toCsv(p.quranRefs),
      hadithRefs: this.toCsv(p.hadithRefs),
      sources: this.toCsv(p.sources),
      planType: p.planType || 'biweekly',
      approach: p.approach ?? '',
      traineeCount: String(p.traineeCount),
      stagePresentation: p.stagePresentation ?? '',
      stageThinking: p.stageThinking ?? '',
      stageDiscussion: p.stageDiscussion ?? '',
      stageReporting: p.stageReporting ?? '',
      groupEndurance: p.groupEndurance ?? '',
      groupSemiSpeed: p.groupSemiSpeed ?? '',
      groupSpeed: p.groupSpeed ?? '',
      evaluationSelf: p.evaluationSelf ?? '',
      status: p.status ?? 'DRAFT'
    };
    this.ready.set(true);
  }

  private toCsv(raw: string | null): string {
    try {
      const v = raw ? JSON.parse(raw) : [];
      if (Array.isArray(v)) return v.join('، ');
      return raw ?? '';
    } catch {
      return raw ?? '';
    }
  }

  private toRefs(text: string): string {
    const items = text
      .split(/،|,/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    return JSON.stringify(items);
  }
}
