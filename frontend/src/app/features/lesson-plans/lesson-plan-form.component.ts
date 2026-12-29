import { CommonModule } from '@angular/common';
import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { AuthService } from '../../core/services/api.service';
import { OfflineQueueService } from '../../core/services/offline-queue.service';
import { FeedbackUiService } from '../../core/services/feedback-ui.service';
import { extractDocText } from '../../core/utils/docx';
import { extractXmindText } from '../../core/utils/xmind';
import { LESSON_PLAN_RULES, prefillFromText } from '../../core/utils/text-prefill';
import { pickSituationalQuote, pickTerm, quoteSituationFrom, PLAN_BENEFITS } from '../../core/utils/motivation';
import { addJournalEntry, latestJournalFor, type JournalEntry } from '../../core/utils/journal';
import { speechSupported, SpeechSession, startSpeech } from '../../core/utils/speech';
import { toFaDigits } from '../../core/utils/jalali';
import { planTypeOptions as buildPlanTypeOptions } from '../../core/utils/labels';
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
  /** راهنمای تولتیپ: کاربر با این فیلد چه کاری می‌تواند بکند */
  hint: string;
}

/** پیشنهاد حاشیه‌ای AI — هرگز خودش متن را جایگزین نمی‌کند. */
interface AiSuggestion {
  key: string;
  label: string;
  text: string;
  /** آیا کادر از قبل پر بوده (جایگزینی فقط با تأیید مربی). */
  hadValue: boolean;
}

interface SectionDef {
  title: string;
  fields: FieldDef[];
}

const SECTIONS: SectionDef[] = [
  {
    title: 'حوزه‌های عمومی',
    fields: [
      {
        key: 'generalObjective',
        label: 'هدف کلی',
        ta: true,
        core: true,
        hint: 'پیام اصلی جلسه را در یک جمله بنویسید؛ همان چیزی که می‌خواهید پایان جلسه در دل و رفتار متربی بنشیند. بقیهٔ اهداف باید به این هدف وصل باشند.'
      },
      {
        key: 'objectives',
        label: 'اهداف (با ویرگول جدا کنید)',
        core: true,
        hint: 'اهداف میانی و کوچک‌تر را یکی‌یکی بنویسید و با ویرگول جدا کنید؛ مثلاً «آشنایی با مفهوم توحید، توانایی بیان دو نمونه در زندگی». هر هدف بهتر است قابل‌سنجش باشد.'
      },
      {
        key: 'behavioralObjectives',
        label: 'اهداف رفتاری',
        ta: true,
        hint: 'رفتار مشخص و قابل‌مشاهده‌ای که انتظار دارید متربی انجام دهد بنویسید؛ نه حس و نگرش، بلکه کار عینی. مثلاً «در هفته سه نماز جماعت شرکت کند».'
      },
      {
        key: 'subHeadings',
        label: 'زیرمباحث',
        ta: true,
        hint: 'سرفصل‌های محتوای جلسه را فهرست کنید تا مشخص باشد درس قرار است از چه مسیرهایی رد شود؛ هر خط یک سرفصل.'
      },
      {
        key: 'prerequisites',
        label: 'پیش‌نیازها',
        ta: true,
        hint: 'بنویسید متربی‌ها پیش از این جلسه چه چیزهایی باید بدانند یا چه چیزی همراه داشته باشند (پیش‌دانسته‌ها، ابزارها، تکالیف قبلی).'
      },
      {
        key: 'diagnosticEvaluation',
        label: 'ارزیابی تشخیصی',
        hint: 'پرسش یا فعالیت کوتاهی که اول جلسه مطرح می‌کنید تا سطح فعلی متربی‌ها را بسنجید و بدانید از کجا شروع کنید.'
      }
    ]
  },
  {
    title: 'حوزه‌های اجرایی',
    fields: [
      {
        key: 'preparationPhase',
        label: 'مرحله آمادگی',
        ta: true,
        hint: 'کارهایی که پیش از شروع جلسه باید انجام دهید را بنویسید: چیدمان محل، آماده‌کردن وسایل، یادآوری به متربی‌ها و…'
      },
      {
        key: 'introductionPhase',
        label: 'مرحله مقدمه‌سازی',
        ta: true,
        hint: 'بنویسید جلسه را چگونه آغاز می‌کنید تا توجه و دل‌ها جلب شود: سلام و احوالپرسی، سؤال چالشی، داستان، قرائت و…'
      },
      {
        key: 'presentationPhase',
        label: 'مرحله ارائه',
        ta: true,
        core: true,
        hint: 'بدنهٔ اصلی تدریس: چه محتوایی، به چه ترتیبی و با چه مثال‌هایی ارائه می‌کنید. مهم‌ترین کادر طرح درس همین است.'
      },
      {
        key: 'summaryPhase',
        label: 'مرحله جمع‌بندی',
        ta: true,
        core: true,
        hint: 'بنویسید پایان جلسه چه پیامی را تکرار یا خلاصه می‌کنید و چگونه جلسه را می‌بندید (دعای پایانی، تکلیف هفته…).'
      },
      {
        key: 'evaluationPhase',
        label: 'مرحله ارزشیابی',
        ta: true,
        hint: 'چگونه در پایان جلسه می‌فهمید هدف محقق شده است: پرسش شفاهی، مشاهدهٔ رفتار، تمرین عملی و…'
      },
      {
        key: 'supplementaryActivities',
        label: 'فعالیت‌های تکمیلی',
        ta: true,
        hint: 'فعالیت‌های فراتر از جلسهٔ اصلی: تکلیف هفته، بازدید، مسابقه، کار گروهی و… که یاد را به زندگی روزمره وصل می‌کند.'
      }
    ]
  },
  {
    title: 'روش تدریس',
    fields: [
      {
        key: 'teachingMethod',
        label: 'روش تدریس',
        core: true,
        hint: 'روش اصلی انتقال مطلب را بنویسید: پرسش‌وپاسخ، قصه، بحث گروهی، ایفای نقش، پروژه و… . اگر چند روش دارید، ترتیبشان را مشخص کنید.'
      },
      {
        key: 'teachingAids',
        label: 'وسایل کمک‌آموزشی',
        hint: 'ابزارهایی که برای این جلسه لازم دارید را فهرست کنید: وایت‌بورد، کلیپ، کارت، کتاب، پوشه و…'
      },
      {
        key: 'evaluationQuestions',
        label: 'سؤالات ارزشیابی',
        ta: true,
        hint: 'سؤالات مشخصی که حین یا پایان جلسه می‌پرسید را بنویسید؛ هر سؤال یک خط. این‌ها همان ابزار مرحلهٔ ارزشیابی‌اند.'
      },
      {
        key: 'contentOutline',
        label: 'طرح محتوا',
        ta: true,
        hint: 'نقشهٔ راه محتوا: سرفصل‌ها و ترتیب پیشرفت درس را با جزئیات بنویسید. اگر متنی بدون تیتر وارد کنید، اینجا ذخیره می‌شود.'
      },
      {
        key: 'evaluationMethod',
        label: 'روش ارزشیابی',
        hint: 'شکل ارزشیابی را مشخص کنید: شفاهی، کتبی، عملکردی، مشاهده‌ای، خودارزیابی متربی و…'
      }
    ]
  },
  {
    title: 'منابع',
    fields: [
      {
        key: 'quranRefs',
        label: 'ارجاعات قرآنی (با ویرگول جدا کنید)',
        hint: 'آیات مرتبط با درس را بنویسید و با ویرگول جدا کنید؛ مثلاً «بقره ۱۵۳، حج ۷۷».'
      },
      {
        key: 'hadithRefs',
        label: 'ارجاعات حدیثی (با ویرگول جدا کنید)',
        hint: 'احادیث مرتبط (منبع + عنوان، مثلاً «کافی، ج۲، باب صبر») را با ویرگول از هم جدا کنید.'
      },
      {
        key: 'sources',
        label: 'منابع (با ویرگول جدا کنید)',
        core: true,
        hint: 'کتاب‌ها و منابعی که طرح را از آن‌ها نوشته‌اید بنویسید. از کارت «کتابخانهٔ آموزشی» همین صفحه هم با دکمۀ «افزودن به منابع» می‌توانید کتاب اضافه کنید.'
      }
    ]
  },
  {
    title: 'مراحل اجرا',
    fields: [
      {
        key: 'stagePresentation',
        label: 'ارائه',
        ta: true,
        hint: 'در این مرحله چه ارائه‌ای دارید: مطلب، سؤال آغازین یا روایتی که بحث را باز می‌کند.'
      },
      {
        key: 'stageThinking',
        label: 'تفکر',
        ta: true,
        hint: 'سؤال یا موضوعی که مطرح می‌کنید تا متربی‌ها چند دقیقه درباره‌اش فکر کنند؛ نوشتن دقیق همین سؤال کمک می‌کند در جلسه جا نماند.'
      },
      {
        key: 'stageDiscussion',
        label: 'بحث و گفت‌وگو',
        ta: true,
        hint: 'محورهایی که درباره‌شان گفت‌وگوی گروهی شکل می‌گیرد را بنویسید؛ چه پرسش‌هایی مطرح و چه جمع‌بندی‌هایی از دل بحث درمی‌آید.'
      },
      {
        key: 'stageReporting',
        label: 'گزارش‌گیری',
        ta: true,
        hint: 'مشخص کنید از چه فرد یا گروهی گزارش می‌خواهید و چه خروجی‌ای انتظار دارید (خلاصهٔ حرف‌های گروه، پاسخ به سؤال…).'
      },
      {
        key: 'groupEndurance',
        label: 'گروهی — استقامت',
        hint: 'تکلیف یا فعالیت گروهی برای متربی‌هایی که با سرعت کمتری پیش می‌روند؛ سطح ساده‌تر و تمرکزی بیشتر.'
      },
      {
        key: 'groupSemiSpeed',
        label: 'گروهی — نیم‌سریع',
        hint: 'فعالیت گروهی برای متربی‌های متوسط؛ نه خیلی ساده، نه خیلی چالشی.'
      },
      {
        key: 'groupSpeed',
        label: 'گروهی — سریع',
        hint: 'فعالیت گروهی برای متربی‌هایی که زودتر می‌گیرند؛ معمولاً تکلیف عمیق‌تر و چالشی‌تر برای جلوگیری از حوصله‌سررفتگی.'
      },
      {
        key: 'evaluationSelf',
        label: 'ارزیابی خود',
        ta: true,
        hint: 'بعد از برگزاری جلسه، عملکرد خودتان را در چند خط بنویسید (چه خوب بود، چه کم بود). این کادر برای ارزیاب و برای بازاندیشی خودتان طلاست.'
      }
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
  imports: [CommonModule, FormsModule, HelpTipComponent],
  styles: [
    `
      .autosave-chip { font-size: 12px; color: #2e7d32; margin-top: 4px; }
      .why-card { background: #fbf9f4; }
      .why-quote { font-size: 14px; line-height: 1.9; }
      .ai-panel { border: 1px dashed #7e57c2; background: var(--lp-surface-2); border-radius: 10px; padding: 10px 12px; margin-top: 10px; }
      .ai-head { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 6px; }
      .ai-row { display: flex; gap: 10px; align-items: flex-start; padding: 6px 0; border-top: 1px solid #e5dbf5; flex-wrap: wrap; }
      .ai-label { font-weight: 600; min-width: 130px; font-size: 13px; }
      .ai-occupied { color: #b26a00; font-weight: 400; font-size: 12px; }
      .ai-text { flex: 1; min-width: 220px; font-size: 13px; color: #4527a0; background: var(--lp-surface); border-radius: 6px; padding: 4px 8px; }
      .why-term { font-size: 12.5px; color: #4b6355; margin: 6px 0 2px; line-height: 1.8; }
      .why-src { color: var(--lp-muted, #8a8578); font-size: 12px; }
      .why-toggle {
        background: none;
        border: none;
        color: inherit;
        cursor: pointer;
        font: inherit;
        font-size: 12px;
        padding: 6px 0 0;
        opacity: 0.8;
      }
      .why-list { margin: 8px 0 0; padding-inline-start: 20px; font-size: 13px; line-height: 2; }
      .label-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .voice-btn {
        border: 1px solid var(--lp-border, #d7d3ca);
        background: var(--lp-surface);
        border-radius: 8px;
        padding: 3px 10px;
        font-size: 12px;
        cursor: pointer;
      }
      .voice-btn.rec { border-color: #c62828; color: #c62828; }
      .done-overlay {
        position: fixed;
        inset: 0;
        background: rgba(20, 18, 14, 0.45);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 60;
        padding: 16px;
      }
      .done-card {
        background: var(--lp-surface);
        border-radius: 14px;
        padding: 20px 22px;
        max-width: 460px;
        width: 100%;
        box-shadow: 0 12px 40px rgba(0, 0, 0, 0.25);
      }
      .done-card h3 { margin: 0 0 6px; }
      .done-count { color: #2e7d32; font-weight: 600; margin: 0 0 8px; }
      .done-impact { color: #1565c0; margin: 0 0 6px; }
      .done-prev { background: #f1f8e9; border-right: 3px solid #7cb342; padding: 6px 10px; border-radius: 6px; font-size: 13px; margin: 0 0 6px; }
      .done-card .field { margin-top: 10px; }
    `,
  ],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">{{ editId() ? 'ویرایش طرح درس' : 'طرح درس جدید' }}</h1>
        <p class="autosave-chip" *ngIf="autoSavedAt()">✓ پیش‌نویس خودکار ذخیره شد ({{ autoSavedAt() }})</p>
      </div>
      <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap">
        <button type="button" class="btn btn-secondary btn-sm" (click)="toggleSimple()">
          {{ simple() ? 'نمایش همهٔ بخش‌ها' : 'حالت ساده (فقط کادرهای اصلی)' }}
        </button>
        <button *ngIf="!editId()" type="button" class="btn btn-secondary btn-sm" (click)="copyFromLast()">
          📋 از روی آخرین طرح
        </button>
      </div>
    </div>

    <!-- انگیزه: نقل روز + هفت فایدهٔ طرح درس از سند کتاب -->
    <div class="card why-card" style="margin-top: 12px">
      <div class="why-quote">{{ quote().text }} <span class="why-src">— {{ quote().source }}</span></div>
      <div class="why-term">📖 واژۀ تربیتی امروز: «{{ term().term }}» — {{ term().meaning }}</div>
      <button type="button" class="why-toggle" (click)="toggleWhy()" title="باز و بسته کردن فهرست فایده‌ها">
        {{ whyOpen() ? '▾ بستن «چرا طرح درس می‌نویسیم؟»' : '▸ چرا اصلاً طرح درس می‌نویسیم؟' }}
      </button>
      <ul class="why-list" *ngIf="whyOpen()">
        <li *ngFor="let b of benefits()">{{ b }}</li>
      </ul>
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
            {{ aiBusy() ? 'در حال فکر کردن…' : '💡 پیشنهاد AI برای حاشیهٔ کار' }}
          </button>
          <small style="color: var(--lp-muted); margin-right: 10px">پیشنهادها را خودت انتخاب می‌کنی؛ مالکیت متن با توست</small>
        </div>
        <div class="ai-panel" *ngIf="aiSuggestions().length > 0">
          <div class="ai-head">
            <strong>پیشنهاد AI 🖋 — هیچ کادری خودش پر نمی‌شود</strong>
            <span style="flex: 1"></span>
            <button type="button" class="btn btn-sm" (click)="applyAllEmpty()">فقط کادرهای خالی را پر کن</button>
            <button type="button" class="btn btn-secondary btn-sm" (click)="dismissAi()">رد همه</button>
          </div>
          <div class="ai-row" *ngFor="let s of aiSuggestions()">
            <div class="ai-label">{{ s.label }} <span class="ai-occupied" *ngIf="s.hadValue">(کادر پر است)</span></div>
            <div class="ai-text">{{ s.text }}</div>
            <button type="button" class="btn btn-secondary btn-sm" (click)="applySuggestion(s)">
              {{ s.hadValue ? 'جایگزینی' : '➕ افزودن' }}
            </button>
          </div>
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
        <h3 class="card-title">واردکردن متن (فایل ورد، XMind یا متن آماده)</h3>
        <p class="import-hint">
          فایل <strong>.docx</strong>، <strong>.xmind</strong> یا متن طرح درس را بدهید تا کادرهای خالی از روی
          تیترها (هدف کلی، ارائه، جمع‌بندی، منابع و…) پیش‌پر شود. کادرهای پرشده تغییر نمی‌کنند.
        </p>
        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center">
          <button type="button" class="btn btn-secondary btn-sm" [disabled]="importBusy()" (click)="fileInput.click()">
            {{ importBusy() ? 'در حال خواندن…' : '📂 انتخاب فایل ورد / XMind / متن' }}
          </button>
          <input #fileInput type="file" accept=".docx,.txt,.md,.xmind" style="display:none" (change)="onImportFile($event)" />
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
            <div class="label-row">
              <label>{{ f.label }} <app-help-tip [text]="f.hint"></app-help-tip></label>
              <button
                *ngIf="f.ta && voiceOk() && VOICE_KEYS.has(f.key)"
                type="button"
                class="voice-btn"
                [class.rec]="listening()"
                (click)="toggleVoice(f.key)"
                title="تبدیل گفتار به متن"
              >
                {{ listening() ? '🔴 در حال شنیدن… (برای توقف بزنید)' : '🎙 گفتار' }}
              </button>
            </div>
            <textarea *ngIf="f.ta" [name]="f.key" [(ngModel)]="form[f.key]"></textarea>
            <input *ngIf="!f.ta" [name]="f.key" [(ngModel)]="form[f.key]" />
          </div>
        </div>
      </div>

      <div class="card" *ngIf="!simple()" style="margin-top: 16px">
        <h3 class="card-title">سایر</h3>
        <div class="grid-2">
          <div class="field">
            <label>نوع طرح <app-help-tip text="بازۀ زمانی طرح را انتخاب کنید: دو‌هفتگی، هفتگی، ماهانه و… اگر مقدار دیگری دارید با برچسب «سایر» نگه داشته می‌شود. این کشویی همان «طرح برای چه دوره‌ای است» را مشخص می‌کند."></app-help-tip></label>
            <select name="planType" [(ngModel)]="form.planType">
              <option *ngFor="let o of planTypeOptions; trackBy: trackPlanType" [value]="o.value">{{ o.label }}</option>
            </select>
            <p class="hint">این طرح برای چه دوره‌ای نوشته شده؟</p>
          </div>
          <div class="field">
            <label>رویکرد <app-help-tip text="رویکرد تربیتی/آموزشی غالب بر طرح را بنویسید؛ مثلاً «قصه‌محور»، «پرسش‌وپاسخ»، «خدمت‌محور». یک یا دو کلمه کافی است."></app-help-tip></label>
            <input name="approach" [(ngModel)]="form.approach" />
          </div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label>تعداد فراگیران <app-help-tip text="تعداد متربی‌های حاضر در حلقه را عددی وارد کنید. در پیام‌های انگیزشی («برنامه برای N متربی آماده شد») و در گزارش‌ها استفاده می‌شود."></app-help-tip></label>
            <input name="traineeCount" type="number" min="0" [(ngModel)]="form.traineeCount" dir="ltr" />
          </div>
          <div class="field">
            <label>وضعیت <app-help-tip text="«پیش‌نویس» یعنی هنوز در حال نوشتن است و کسی جز شما نمی‌بیند؛ «ثبت‌شده» یعنی نهایی شده و برای ارزیابی و مدیران ارسال می‌شود. هر وقت خواستید می‌توانید ویرایش و دوباره ثبت کنید."></app-help-tip></label>
            <select name="status" [(ngModel)]="form.status">
              <option value="DRAFT">پیش‌نویس</option>
              <option value="SUBMITTED">ثبت‌شده</option>
            </select>
          </div>
        </div>
      </div>

      <div style="display: flex; gap: 10px; margin-top: 18px; justify-content: flex-end; flex-wrap: wrap; align-items: center">
        <button type="button" class="btn btn-secondary" (click)="cancel()">انصراف</button>
        <app-help-tip text="بدون ذخیرۀ سروری به فهرست طرح‌ها برمی‌گردید؛ نگران نباشید — پیش‌نویس خودکارِ محلی تا ۱۰ ثانیه یک‌بار حفظ شده و دفعۀ بعد همین‌جا ادامه می‌دهید." />
        <button *ngIf="!editId()" type="button" class="btn btn-secondary" [disabled]="busy()" (click)="saveDraftLocal()">💾 فعلاً همین؛ ادامه می‌دهم</button>
        <app-help-tip *ngIf="!editId()" text="وضعیت فعلی فرم را در همین مرورگر ذخیره می‌کند (روی سرور نه) تا بعداً از همان نقطه ادامه دهید. برای دستگاه دیگر منتقل نمی‌شود." />
        <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="submitAs('DRAFT')">ذخیره پیش‌نویس</button>
        <app-help-tip text="طرح را با وضعیت «پیش‌نویس» روی سرور ذخیره می‌کند؛ فقط خودتان می‌بینید و هر وقت خواستید ویرایش و ثبت نهایی می‌کنید." />
        <button class="btn" [disabled]="busy()" (click)="submitAs('SUBMITTED')">{{ busy() ? 'در حال ذخیره...' : (editId() ? 'ذخیره تغییرات' : '✓ ثبت طرح') }}</button>
        <app-help-tip text="ثبت نهایی با وضعیت «ثبت‌شده»؛ طرح برای ارزیابی و مدیران قابل‌مشاهده می‌شود. اگر اینترنت نداشته باشید، در صف ارسال می‌ماند و خودکار فرستاده می‌شود." />
      </div>
    </form>

    <!-- آیین ۳ خطی پایان -->
    <div class="done-overlay" *ngIf="done()">
      <div class="done-card">
        <h3>✓ طرح ثبت شد</h3>
        <p class="done-count" *ngIf="doneCount() !== null">این {{ toFa(doneCount()!) }}مین طرح شما در این ماه است.</p>
        <p class="done-impact" *ngIf="doneImpact()">{{ doneImpact() }}</p>
        <p class="done-prev" *ngIf="prevJournal() as pj">
          آخرین بازاندیشی‌ات: «{{ pj.next || pj.better }}» — اگر محقق شد، آفرین؛ اگر نشد، همین‌جا نسخهٔ بهتری بنویس.
        </p>
        <p class="hint">اختیاری — ده ثانیه وقت بگذار؛ هفتهٔ بعد از همین‌جا ادامه می‌دهی:</p>
        <div class="field"><label>یک چیز که خوب بود <app-help-tip text="یک نکته از اجرای این طرح که خوب از آب درآمد؛ ثبتش می‌شود تا هفتهٔ بعد یادآوری‌ات کنند."></app-help-tip></label><input name="rg" [(ngModel)]="reflectGood" /></div>
        <div class="field"><label>یک چیز که بهتر شود <app-help-tip text="یک ایراد یا کمبود که هفتهٔ بعد می‌خواهید بهترش کنید. همین سه خط، دفتر بازاندیشی مربی را می‌سازد."></app-help-tip></label><input name="rb" [(ngModel)]="reflectBetter" /></div>
        <div class="field"><label>برای هفتهٔ بعد… <app-help-tip text="یک اقدام مشخص برای هفتهٔ بعد بنویسید؛ آخرین بازاندیشی‌تان در انتهای طرح بعدی دوباره به شما نشان داده می‌شود تا ببینید محقق شده یا نه."></app-help-tip></label><input name="rn" [(ngModel)]="reflectNext" /></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap;align-items:center">
          <button type="button" class="btn btn-secondary" (click)="finishJournal(false)">بی‌خیال، فقط برو</button>
          <app-help-tip text="بدون ثبت بازاندیشی به صفحۀ طرح می‌روید؛ سه خط بالا پاک می‌شود ولی طرح ثبت‌شدۀ شما دست‌نخورده است." />
          <button type="button" class="btn" (click)="finishJournal(true)">ثبت بازاندیشی و ادامه</button>
          <app-help-tip text="سه خط بالا را در دفتر بازاندیشی ذخیره می‌کند و به صفحۀ طرح می‌رود؛ هفتهٔ بعد همان‌جا پیش‌تان می‌گذارندش." />
        </div>
      </div>
    </div>

    <ng-template #loading>
      <div class="card"><div class="empty">در حال بارگذاری...</div></div>
    </ng-template>
  `
})
export class LessonPlanFormComponent implements OnInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly feedbackUi = inject(FeedbackUiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly offline = inject(OfflineQueueService);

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
  readonly aiSuggestions = signal<AiSuggestion[]>([]);
  readonly info = signal<string | null>(null);
  // بازخورد #۷: حالت ساده + واردکردن ورد/متن
  readonly simple = signal(localStorage.getItem('morabbi.plan.simple') === '1');
  readonly importBusy = signal(false);
  importText = '';
  form: PlanForm = emptyForm();

  // «نوع طرح»: کشوییِ برچسب‌فارسی. اگر مقدار کهنه‌ای در فهرست نبود، با برچسب «سایر: …» نگه داشته می‌شود.
  get planTypeOptions(): { value: string; label: string }[] {
    return buildPlanTypeOptions(this.form.planType);
  }
  trackPlanType(_: number, o: { value: string }): string {
    return o.value;
  }

  // ——— انگیزه (چرایی + نقل روز) ———
  readonly quote = signal(
    pickSituationalQuote('plan', quoteSituationFrom(localStorage.getItem('morabbi.plan.lastSubmit')))
  );
  readonly term = signal(pickTerm());
  readonly benefits = signal<string[]>(PLAN_BENEFITS);
  readonly whyOpen = signal(localStorage.getItem('morabbi.why.plan') !== '0');
  toggleWhy(): void {
    const v = !this.whyOpen();
    this.whyOpen.set(v);
    localStorage.setItem('morabbi.why.plan', v ? '1' : '0');
  }

  // ——— چابکی: پیش‌نویس خودکار + حافظه + کپی از آخرین ———
  private readonly draftKey = 'morabbi_plan_draft_v1';
  private lastDraftJson = '';
  private autoTimer: ReturnType<typeof setInterval> | null = null;
  readonly autoSavedAt = signal<string | null>(null);
  readonly toFa = toFaDigits;

  saveDraftLocal(): void {
    try {
      const json = JSON.stringify(this.form);
      localStorage.setItem(this.draftKey, json);
      this.lastDraftJson = json;
      this.info.set('پیش‌نویس ذخیره شد؛ هر وقت برگشتی، از همین‌جا ادامه می‌دهی.');
      this.error.set(null);
    } catch {
      this.error.set('ذخیره پیش‌نویس محلی ممکن نشد.');
    }
  }

  private loadDraftLocal(): void {
    try {
      const raw = localStorage.getItem(this.draftKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PlanForm>;
      this.form = { ...emptyForm(), ...parsed };
      this.lastDraftJson = raw;
      this.info.set('پیش‌نویس نیمه‌کاره بازیابی شد.');
    } catch {
      // ignore invalid draft
    }
  }

  private clearDraftLocal(): void {
    try {
      localStorage.removeItem(this.draftKey);
    } catch {
      // ignore
    }
  }

  private autoTick(): void {
    if (this.editId() || this.done()) return;
    const json = JSON.stringify(this.form);
    if (json === this.lastDraftJson) return;
    try {
      localStorage.setItem(this.draftKey, json);
      this.lastDraftJson = json;
      const d = new Date();
      this.autoSavedAt.set(toFaDigits(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`));
    } catch {
      // ignore
    }
  }

  private persistDefaults(): void {
    try {
      const f = this.form;
      localStorage.setItem(
        'morabbi.plan.defaults',
        JSON.stringify({
          branchId: f.branchId,
          grade: f.grade,
          sessionCount: f.sessionCount,
          teachingMethod: f.teachingMethod,
          planType: f.planType,
          approach: f.approach,
          traineeCount: f.traineeCount
        })
      );
    } catch {
      // ignore
    }
  }

  private applyDefaults(): void {
    try {
      const raw = localStorage.getItem('morabbi.plan.defaults');
      if (!raw) return;
      const d = JSON.parse(raw) as Partial<PlanForm>;
      this.form = { ...this.form, ...d };
    } catch {
      // ignore
    }
  }

  /** تنظیمات ثابت را از آخرین طرح برمی‌دارد (متن طرح عمداً کپی نمی‌شود). */
  copyFromLast(): void {
    this.auth.getLessonPlans().subscribe({
      next: (list) => {
        const uid = this.auth.user()?.id;
        const mine = list
          .filter((p) => !this.auth.isStaff() || !uid || p.instructorId === uid)
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        const last = mine[0];
        if (!last) {
          this.info.set('طری برای الگوگیری یافت نشد.');
          return;
        }
        const f = this.form;
        if (!f.grade && last.grade) f.grade = last.grade;
        if (f.sessionCount === '1' && last.sessionCount > 1) f.sessionCount = String(last.sessionCount);
        if (!f.teachingMethod && last.teachingMethod) f.teachingMethod = last.teachingMethod;
        if (!f.approach && last.approach) f.approach = last.approach;
        if (f.traineeCount === '0' && last.traineeCount) f.traineeCount = String(last.traineeCount);
        if (f.branchId == null && last.branchId) f.branchId = last.branchId;
        this.info.set(`تنظیمات ثابت از «${last.title}» (آخرین طرح) گرفته شد.`);
      },
      error: () => this.error.set('دریافت آخرین طرح ممکن نشد.')
    });
  }

  // ——— گفتار به متن ———
  readonly listening = signal(false);
  private speech: SpeechSession | null = null;
  /** فقط کادرهای پُرمحتوا دکمهٔ گفتار می‌گیرند تا شلوغ نشود. */
  readonly VOICE_KEYS = new Set(['contentOutline', 'presentationPhase', 'summaryPhase', 'objectives', 'generalObjective']);
  voiceOk(): boolean {
    return speechSupported();
  }

  toggleVoice(field: keyof PlanForm): void {
    if (this.listening()) {
      this.stopSpeech();
      return;
    }
    this.error.set(null);
    this.speech = startSpeech({
      onFinal: (t) => {
        const box = this.form[field];
        const cur = typeof box === 'string' ? box.trim() : '';
        (this.form[field] as unknown as string) = cur ? `${cur} ${t}` : t;
      },
      onError: (m) => {
        this.error.set(m);
        this.listening.set(false);
      },
      onEnd: () => this.listening.set(false)
    });
    if (this.speech) this.listening.set(true);
  }

  private stopSpeech(): void {
    this.speech?.stop();
    this.speech = null;
    this.listening.set(false);
  }

  // ——— آیین پایان ———
  readonly done = signal(false);
  readonly doneId = signal<number | null>(null);
  readonly doneCount = signal<number | null>(null);
  readonly doneImpact = signal<string | null>(null);
  readonly prevJournal = signal<JournalEntry | null>(null);
  reflectGood = '';
  reflectBetter = '';
  reflectNext = '';

  finishJournal(save: boolean): void {
    if (
      save &&
      (this.reflectGood.trim() || this.reflectBetter.trim() || this.reflectNext.trim())
    ) {
      addJournalEntry({
        kind: 'plan',
        title: this.form.title || 'طرح درس',
        good: this.reflectGood.trim(),
        better: this.reflectBetter.trim(),
        next: this.reflectNext.trim()
      });
    }
    this.feedbackUi.nudgeWith('طرح درس ذخیره شد؛ چیزی کم یا مبهم بود؟', {
      message: 'بازخورد دربارهٔ فرم طرح درس: ',
      category: 'ux'
    });
    this.router.navigate(['/lesson-plans', this.doneId()]);
  }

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

  /** فایل ورد / XMind / متن → متن → پیش‌پرکردن. (بازخورد #۳۰: XMind هم اضافه شد) */
  async onImportFile(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.importBusy.set(true);
    this.error.set(null);
    this.info.set(null);
    try {
      const name = (file.name || '').toLowerCase();
      const text = name.endsWith('.xmind') ? await extractXmindText(file) : await extractDocText(file);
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
    // متنِ بدون تیتر: اگر «طرح محتوا» خالی بود، همان‌جا بریز (بازخورد #۴۵)
    const leftover = res.leftover.trim();
    if (leftover.length >= 10 && !fields.contentOutline.trim()) {
      fields.contentOutline = leftover;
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

    // وضعیت «بعد از ارزیابی درخشان» — نقل تشویقی همان لحظه
    if (!this.auth.isStaff()) {
      this.auth.getMyEvaluationTrend('lesson_plan', 1).subscribe({
        next: (r) => {
          const p = (r.points ?? [])[0];
          if (p && p.percent !== null && p.percent >= 85) {
            this.quote.set(pickSituationalQuote('plan', 'praised'));
          }
        },
        error: () => {
          // کارت انگیزه اختیاری است
        }
      });
    }

    this.auth.getBranches().subscribe((b) => {
      this.branches.set(b);
      if (!this.editId() && this.auth.user()?.branchId) {
        this.form.branchId = this.auth.user()!.branchId;
        this.lastDraftJson = JSON.stringify(this.form); // مقدار پیش‌فرض شعبه، «تغییر کاربر» نیست (بازخورد #24)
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
      this.applyDefaults();
      const fromModel = this.takeModelSeed();
      if (!fromModel) this.loadDraftLocal();
      this.ready.set(true);
    }
    this.showBranch.set(this.auth.isStaff());
    // خط مبنا برای خودکارذخیره: بدون تغییر واقعی، «پیش‌نویس ذخیره شد» نمایش داده نشود (بازخورد #۲۴)
    this.lastDraftJson = JSON.stringify(this.form);
    this.autoTimer = setInterval(() => this.autoTick(), 10_000);
  }

  ngOnDestroy(): void {
    if (this.autoTimer) clearInterval(this.autoTimer);
    this.stopSpeech();
  }

  /**
   * گنجینۀ طرح‌ها: اگر مربی «برداشت از الگو» را زده، طرح کامل در sessionStorage است؛
   * آن را پیش‌پر می‌کنیم — مالکیت متن با مربی است، الگو فقط استخوان‌بندی می‌دهد.
   */
  private takeModelSeed(): boolean {
    const raw = sessionStorage.getItem('morabbi.plan.modelSeed');
    if (!raw) return false;
    sessionStorage.removeItem('morabbi.plan.modelSeed');
    try {
      const p = JSON.parse(raw) as LessonPlan;
      this.fillFromPlan(p);
      this.form.status = 'DRAFT';
      const myBranch = this.auth.user()?.branchId;
      if (myBranch) this.form.branchId = myBranch;
      this.info.set(`برداشتی از الگوی «${p.title}» — حالا رویش خودت بنویس؛ الگو نقطۀ شروع است، نه اجبار.`);
      return true;
    } catch {
      return false;
    }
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
      this.error.set('برای پیشنهاد AI، موضوع را وارد کنید.');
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
        const sugg = this.collectAiSuggestions(res.plan);
        if (sugg.length === 0) {
          this.info.set('AI چیز تازه‌ای نداشت (پاسخ خالی بود).');
          return;
        }
        this.aiSuggestions.set(sugg);
        this.info.set(`AI ${sugg.length} پیشنهاد داد — هرکدام را که پسندیدی خودت اضافه کن.`);
      },
      error: (err) => {
        this.aiBusy.set(false);
        this.error.set(err?.error?.message ?? 'خطا در دریافت پیشنهاد AI');
      }
    });
  }

  /**
   * AI مربی است نه جانشین: پیشنهادها در حاشیه می‌مانند تا مربی انتخاب کند.
   * مالکیت متن، منبع افتخار و «کفایت» مربی است.
   */
  private collectAiSuggestions(plan: Record<string, unknown>): AiSuggestion[] {
    const labels: Record<string, string> = {};
    for (const s of this.sections) for (const f of s.fields) labels[f.key] = f.label;
    const out: AiSuggestion[] = [];
    for (const key of Object.keys(plan)) {
      const value = plan[key];
      if (value === null || value === undefined) continue;
      const text = Array.isArray(value)
        ? value
            .map((x) => String(x).trim())
            .filter((x) => x.length > 0)
            .join('، ')
        : String(value).trim();
      if (!text) continue;
      const current = (this.form as unknown as Record<string, unknown>)[key];
      if (typeof current !== 'string') continue;
      out.push({ key, label: labels[key] ?? key, text, hadValue: current.trim() !== '' });
    }
    return out;
  }

  applySuggestion(s: AiSuggestion): void {
    const cur = (this.form as unknown as Record<string, unknown>)[s.key];
    if (typeof cur === 'string' && cur.trim() !== '' && !confirm(`کادر «${s.label}» پر است. متن فعلی با پیشنهاد AI جایگزین شود؟`)) {
      return;
    }
    (this.form as unknown as Record<string, unknown>)[s.key] = s.text;
    this.aiSuggestions.update((l) => l.filter((x) => x.key !== s.key));
  }

  applyAllEmpty(): void {
    const empties = this.aiSuggestions().filter((s) => !s.hadValue);
    for (const s of empties) {
      (this.form as unknown as Record<string, unknown>)[s.key] = s.text;
    }
    this.aiSuggestions.update((l) => l.filter((s) => s.hadValue));
    this.info.set(`${empties.length} کادر خالی با پیشنهاد AI پر شد؛ کادرهای پُر دست‌نخورده ماند.`);
  }

  dismissAi(): void {
    this.aiSuggestions.set([]);
    this.info.set('پیشنهادهای AI رد شد؛ هر وقت خواستی دوباره بگیر.');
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
    this.submitAs(this.form.status === 'SUBMITTED' ? 'SUBMITTED' : 'DRAFT');
  }

  submitAs(status: 'DRAFT' | 'SUBMITTED'): void {
    const f = this.form;
    if (!f.title.trim()) {
      this.error.set('عنوان طرح الزامی است.');
      return;
    }
    f.status = status;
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
        this.clearDraftLocal();
        this.persistDefaults();
        this.stopSpeech();
        if (status === 'SUBMITTED') {
          this.busy.set(false);
          this.doneId.set(res.lessonPlan.id);
          this.done.set(true);
          localStorage.setItem('morabbi.plan.lastSubmit', new Date().toISOString());
          const n = res.lessonPlan.traineeCount || 0;
          const branchName =
            this.branches().find((b) => b.id === res.lessonPlan.branchId)?.name ||
            this.auth.user()?.branchName ||
            null;
          if (n > 0) {
            this.doneImpact.set(
              `برنامۀ این هفته برای ${n} متربی${branchName ? ` در حلقۀ «${branchName}»` : ''} آماده شد ✓`
            );
          } else if (branchName) {
            this.doneImpact.set(`طرح حلقۀ «${branchName}» ثبت شد ✓`);
          }
          const pj = latestJournalFor('plan');
          if (pj) {
            this.prevJournal.set(pj);
            if (!this.reflectNext.trim() && pj.next) this.reflectNext = pj.next;
          }
          const ym = (res.lessonPlan.createdAt || '').slice(0, 7);
          if (this.auth.isStaff() || !ym) {
            this.doneCount.set(null);
          } else {
            this.auth.getLessonPlans().subscribe({
              next: (list) =>
                this.doneCount.set(list.filter((p) => (p.createdAt || '').slice(0, 7) === ym).length),
              error: () => this.doneCount.set(null)
            });
          }
          return;
        }
        this.feedbackUi.nudgeWith('طرح درس ذخیره شد؛ چیزی کم یا مبهم بود؟', {
          message: 'بازخورد دربارهٔ فرم طرح درس: ',
          category: 'ux'
        });
        this.router.navigate(['/lesson-plans', res.lessonPlan.id]);
      },
      error: (err) => {
        this.busy.set(false);
        if (!this.editId() && status === 'SUBMITTED' && (!navigator.onLine || err?.status === 0)) {
          this.offline.enqueue('plan', payload as unknown as Record<string, unknown>, f.title || 'طرح بی‌عنوان');
          this.info.set('اتصال نداری — طرح در صف ماند؛ به‌محض آمدن اینترنت خودش ارسال می‌شود.');
          setTimeout(() => this.router.navigate(['/lesson-plans']), 1200);
          return;
        }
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
    // خط مبنا بعد از پرشدن فرم بازنشانی شود تا «ذخیره خودکار» بی‌دلیل ظاهر نشود (بازخورد #24)
    this.lastDraftJson = JSON.stringify(this.form);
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
