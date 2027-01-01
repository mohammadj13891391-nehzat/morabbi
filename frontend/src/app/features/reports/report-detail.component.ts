import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { AiEvaluateResult, DailyReport, DocumentRevision, Evaluation, EvaluationCriteria, EvaluationSummary } from '../../core/models/morabbi.models';
import {
  formatDate as formatDateFn,
  parseJsonList,
  parseJsonRecord,
  planTypeLabel as planTypeLabelFn,
  reportPatternLabel as reportPatternLabelFn,
  reportStyleLabel as reportStyleLabelFn,
  statusLabel as statusLabelFn
} from '../../core/utils/labels';
import { putStructureSeed } from '../../core/utils/report-structure';
import { saveBlob } from '../../core/utils/download';
import { CommentsComponent } from '../../shared/components/comments.component';
import { RevisionHistoryComponent } from '../../shared/components/revision-history.component';
import { HelpTipComponent } from '../../shared/help-tip.component';
import {
  CHECKLIST_TEXT_MAX,
  describeEvalChecklist,
  emptyEvalChecklist,
  evalChecklistProgress,
  EVAL_SECTIONS,
  isOnePlusOneSatisfied,
  parseEvalChecklist,
  serializeEvalChecklist,
  suggestSections,
  type EvalChecklist,
  type EvalSectionKey
} from '../../core/utils/eval-review';

@Component({
  selector: 'app-report-detail',
  imports: [CommonModule, FormsModule, CommentsComponent, RevisionHistoryComponent, HelpTipComponent],
  styles: [
    `
      .eval-checklist {
        background: var(--lp-surface-2);
        border: 1px solid var(--lp-border, #e2e8f0);
        border-right: 3px solid #2e7d32;
        margin: 14px 0;
        padding: 12px 14px;
      }
      .eval-checklist .ec-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 4px;
      }
      .eval-checklist .ec-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
        gap: 6px 12px;
        margin-bottom: 10px;
      }
      .eval-checklist .ec-item {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 13px;
        cursor: pointer;
      }
      .eval-checklist .ec-item input {
        width: auto;
        accent-color: #2e7d32;
      }
    `,
  ],
  template: `
    <div class="page-header">
      <h1 class="page-title">گزارش: {{ report()?.subject ?? '...' }}</h1>
      <div class="toolbar">
        <span class="badge badge-{{ report()?.status || 'draft' }}">{{ statusLabel(report()?.status) }}</span>
        <app-help-tip text="این نشان وضعیت گزارش را نشان می‌دهد: «پیش‌نویس» فقط پیش خودتان است، «ثبت‌شده» برای ارزیابی ارسال شده، «بازگردانده‌شده» یعنی ارزیاب اصلاح خواسته، و «تأییدشده» یعنی نهایی شده." />
        <span class="badge" *ngIf="report()?.isModel" title="گزارش الگو">⭐ الگو</span>
        <app-help-tip *ngIf="report()?.isModel" text="با نشان «⭐ الگو» یعنی مدیر این گزارش را به گنجینۀ الگوها اضافه کرده تا الگوی نوشتن گزارش‌های بعدی باشد." />
        <button
          *ngIf="canEdit()"
          class="btn btn-secondary btn-sm"
          (click)="router.navigate(['/reports', id(), 'edit'])"
        >
          ویرایش
        </button>
        <app-help-tip *ngIf="canEdit()" text="شما را به فرم ویرایش همین گزارش می‌برد؛ تغییرات پس از ذخیره روی سرور ثبت می‌شود. اگر گزارش ثبت‌شده باشد، پس از ویرایش دوباره باید ثبتش کنید." />
        <button *ngIf="canReturn()" class="btn btn-danger btn-sm" (click)="returnMode.set(!returnMode())">
          {{ returnMode() ? 'انصراف' : 'بازگردانی' }}
        </button>
        <app-help-tip *ngIf="canReturn()" text="اگر گزارش نیاز به اصلاح دارد، با این دکمه کادر دلیل بازگردانی باز می‌شود؛ پس از تأیید، گزارش به حالت «بازگردانده‌شده» می‌رود و مربی اعلان می‌گیرد." />
        <button *ngIf="report()?.isModel" class="btn btn-secondary btn-sm" (click)="takeStructure()">
          🧱 برداشت ساختار
        </button>
        <app-help-tip *ngIf="report()?.isModel" text="ساختار بخش‌های این گزارش به فرم «گزارش جدید» منتقل می‌شود تا با محتوای خودتان پرش کنید؛ متن گزارش کپی نمی‌شود." />
        <button *ngIf="canManage() && report()" class="btn btn-secondary btn-sm" (click)="toggleModel()">
          {{ report()!.isModel ? 'برداشتن نشان الگو' : '⭐ گزارش الگو کن' }}
        </button>
        <app-help-tip *ngIf="canManage() && report()" text="این گزارش را به (یا از) گنجینۀ الگوها اضافه یا حذف می‌کند؛ فقط مدیران به گنجینۀ گزارش‌ها دسترسی دارند." />
        <button class="btn btn-secondary btn-sm" [disabled]="pdfBusy()" (click)="downloadPdf()">
          {{ pdfBusy() ? 'در حال ساخت PDF...' : '⬇ دانلود PDF' }}
        </button>
        <app-help-tip text="نسخۀ چاپی کامل این گزارش را با فرمت PDF روی دستگاه شما ذخیره می‌کند؛ برای بایگانی یا ارائه مناسب است." />
        <button class="btn btn-secondary btn-sm" [disabled]="pdfBusy()" (click)="downloadWord()">
          {{ pdfBusy() ? 'در حال ساخت Word...' : '⬇ دانلود Word' }}
        </button>
        <app-help-tip text="نسخۀ قابل ویرایش این گزارش را با فرمت Word روی دستگاه شما ذخیره می‌کند؛ برای ویرایش یا ارسال مناسب است." />
      </div>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <div class="card" *ngIf="returnMode()">
      <h3 class="card-title">بازگردانی گزارش <app-help-tip text="این کادر وقتی باز می‌شود که بخواهید گزارش را برای اصلاح به مربی برگردانید؛ دلیل را بنویسید تا مربی بداند دقیقاً چه چیزی را درست کند."></app-help-tip></h3>
      <div class="field">
        <label>توضیحات / دلایل بازموردانی <app-help-tip text="بنویسید کدام بخش‌های گزارش نیاز به اصلاح دارد و چرا؛ این متن برای مربی ارسال می‌شود، پس دوستانه و مشخص باشد."></app-help-tip></label>
        <textarea [(ngModel)]="returnComment" name="returnComment"></textarea>
      </div>
      <button class="btn btn-danger btn-sm" [disabled]="busy()" (click)="doReturn()">تأیید بازموردانی</button>
      <app-help-tip text="گزارش به حالت «بازگردانده‌شده» می‌رود و مربی با اعلان خبردار می‌شود؛ تا وقتی اصلاح نکند در وضعیت ارزیابی نمی‌ماند." />
    </div>

    <div class="card" *ngIf="markMode()">
      <h3 class="card-title">⭐ افزودن به گنجینۀ الگوها <app-help-tip text="اگر این گزارش کیفیت خوبی دارد، با ثبت در گنجینه آن را به الگویی برای سایر مربی‌ها تبدیل کنید؛ ساختارش قابل برداشت می‌شود."></app-help-tip></h3>
      <div class="field">
        <label>این گزارش چرا الگو است؟ (یک خط — در گنجینه و اعلان نویسنده نمایش داده می‌شود) <app-help-tip text="در یک خط بگویید چه چیزی این گزارش را ارزشمند کرده؛ مثلاً «دقت در ثبت واکنش‌های متربی‌ها». همین متن را نویسنده هم در اعلان می‌بیند."></app-help-tip></label>
        <textarea [(ngModel)]="modelNote" name="modelNote" rows="2"></textarea>
      </div>
      <div style="display: flex; gap: 8px">
        <button class="btn btn-sm" [disabled]="busy()" (click)="confirmMark()">ثبت در گنجینه</button>
        <app-help-tip text="نشان «⭐ الگو» روی گزارش می‌نشیند و نویسنده با یک اعلان خبردار می‌شود؛ گزارش در گنجینۀ مدیران قابل دیدن می‌شود." />
        <button class="btn btn-secondary btn-sm" (click)="markMode.set(false)">انصراف</button>
        <app-help-tip text="بدون هیچ تغییری به صفحۀ گزارش برمی‌گردید؛ نشان الگو زده نمی‌شود." />
      </div>
      <p class="hint">گنجینۀ گزارش‌ها فقط برای مدیران است؛ مربی‌ها آن را نمی‌بینند.</p>
    </div>

    <div class="card" *ngIf="report()">
      <dl class="kv">
        <dt>تاریخ</dt>
        <dd>{{ formatDate(report()!.date) }}</dd>
        <dt>مربی</dt>
        <dd>{{ report()!.instructor?.name ?? '—' }}</dd>
        <dt>شعبه</dt>
        <dd>{{ report()!.branch?.name ?? '—' }}</dd>
        <dt>مخاطبان</dt>
        <dd>{{ report()!.audience || '—' }}</dd>
        <dt>نوع طرح</dt>
        <dd>{{ planTypeLabel(report()!.planType) }}</dd>
        <dt>رویکرد</dt>
        <dd>{{ report()!.approach || '—' }}</dd>
        <dt>الگوی گزارش</dt>
        <dd>{{ reportPatternLabel(report()!.reportPattern) }}</dd>
        <dt>سبک گزارش</dt>
        <dd>{{ reportStyleLabel(report()!.reportStyle) }}</dd>
        <dt>تعداد حاضرین</dt>
        <dd>{{ report()!.attendeesCount }}</dd>
        <dt>خلاصه</dt>
        <dd>{{ report()!.summary || '—' }}</dd>
        <dt>متن گزارش</dt>
        <dd>{{ report()!.content || '—' }}</dd>
        <dt>توصیه‌ها</dt>
        <dd>{{ report()!.recommendations || '—' }}</dd>
        <dt>چالش‌ها</dt>
        <dd>{{ report()!.challenges || '—' }}</dd>
        <dt>راه‌حل‌ها</dt>
        <dd>{{ report()!.solutions || '—' }}</dd>
        <dt>یادداشت‌های تربیتی</dt>
        <dd>{{ report()!.pedagogicalNotes || '—' }}</dd>
        <dt>ارجاعات قرآنی</dt>
        <dd>{{ quranRefs().length ? quranRefs().join('، ') : '—' }}</dd>
        <dt>ارجاعات حدیثی</dt>
        <dd>{{ hadithRefs().length ? hadithRefs().join('، ') : '—' }}</dd>
        <dt>نتیجه ارزیابی</dt>
        <dd>{{ report()!.evaluationResult || '—' }}</dd>
        <dt>تاریخ ارزیابی</dt>
        <dd>{{ formatDate(report()!.evaluatedAt) }}</dd>
        <ng-container *ngIf="report()!.isModel">
          <dt>چرا الگو است؟</dt>
          <dd>⭐ {{ report()!.modelNote || 'به تشخیص مدیر' }}</dd>
        </ng-container>
      </dl>
    </div>

    <div class="card" style="margin-top: 16px" *ngIf="report()">
      <div class="section-title">مراحل اجرا <app-help-tip text="چهار phase اجرای حلقه (ارائه، تفکر، بحث، گزارش) و زمان‌بندی گروه‌بندی متربی‌ها را نشان می‌دهد؛ «استقامت/نیم‌سریع/سریع» سطح سرعت کار هر گروه است."></app-help-tip></div>
      <dl class="kv">
        <dt>ارائه</dt>
        <dd>{{ report()!.stagePresentation || '—' }}</dd>
        <dt>تفکر</dt>
        <dd>{{ report()!.stageThinking || '—' }}</dd>
        <dt>بحث و گفت‌وگو</dt>
        <dd>{{ report()!.stageDiscussion || '—' }}</dd>
        <dt>گزارش‌گیری</dt>
        <dd>{{ report()!.stageReporting || '—' }}</dd>
        <dt>گروهی — استقامت</dt>
        <dd>{{ report()!.groupEndurance || '—' }}</dd>
        <dt>گروهی — نیم‌سریع</dt>
        <dd>{{ report()!.groupSemiSpeed || '—' }}</dd>
        <dt>گروهی — سریع</dt>
        <dd>{{ report()!.groupSpeed || '—' }}</dd>
        <dt>ارزیابی خود</dt>
        <dd>{{ report()!.evaluationSelf || '—' }}</dd>
      </dl>
    </div>

    <div class="card" style="margin-top: 16px" *ngIf="canEvaluate()">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap">
        <h3 class="card-title" style="margin: 0">{{ editingEvalId() ? 'ویرایش ارزیابی' : 'ارزیابی جدید' }} <app-help-tip text="به هر معیار امتیاز ۰ تا ۱۰۰ بدهید و دیدگاه کلی بنویسید؛ وضعیت «پیش‌نویس» فقط ذخیره می‌شود، «نهایی» گزارش را تأیید و «اصلاح‌شده» یعنی پس از بازگشت، اصلاح را دیدید."></app-help-tip></h3>
        <button class="btn btn-secondary btn-sm" [disabled]="aiBusy() || busy()" (click)="runAiEvaluate()">
          {{ aiBusy() ? 'در حال ارزیابی هوشمند...' : 'ارزیابی هوشمند (AI)' }}
        </button>
        <app-help-tip text="متن گزارش را تحلیل می‌کند و درصد و امتیاز پیشنهادی هر معیار را همان‌جا در فرم می‌نشاند؛ شما می‌توانید قبل از ثبت هر امتیازی را دستی عوض کنید." />
      </div>
      <div class="alert alert-info ai-result" *ngIf="aiResult()">
        <div *ngIf="aiResult()!.suggestedPercent !== null" class="ai-percent">
          درصد پیشنهادی AI: <strong>{{ aiResult()!.suggestedPercent }}٪</strong>
        </div>
        <div *ngIf="aiResult()!.suggestedComment" class="ai-comment">{{ aiResult()!.suggestedComment }}</div>
        <ul *ngIf="aiResult()!.suggestions.length" class="ai-suggestions">
          <li *ngFor="let s of aiResult()!.suggestions">{{ s }}</li>
        </ul>
      </div>
      <div *ngIf="criteria().length === 0" class="empty">معیار ارزیابی تعریف نشده است.</div>
      <small style="color: var(--lp-muted); display: block; margin-bottom: 8px">
        نمره هر معیار: ۰ تا ۱۰۰ (۱۰۰ = عالی، ۰ = بسیار ضعیف)
      </small>
      <div *ngFor="let c of criteria()" class="field" style="display: flex; align-items: center; gap: 10px">
        <label style="flex: 1; margin: 0"
          >{{ c.title }} <small>({{ c.weight }})</small></label
        >
        <input
          style="width: 90px"
          type="number"
          min="0"
          max="100"
          [ngModel]="scores()[c.id] ?? 0"
          (ngModelChange)="setScore(c.id, $event)"
        />
      </div>
      <div class="field">
        <label>دیدگاه کلی <app-help-tip text="جمع‌بندی نظر خود را دربارهٔ کل گزارش بنویسید؛ نقاط قوت و موارد قابل‌بهتر شدن. این متن برای مربی و مدیران قابل خواندن است."></app-help-tip></label>
        <textarea [(ngModel)]="overallComment" name="overallComment"></textarea>
      </div>
      <div class="card eval-checklist">
        <div class="ec-head">
          <h4 class="card-title" style="margin: 0">چک‌لیست بازبین <app-help-tip text="چهار بخش ساختاری گزارش را خودتان تیک بزنید و قوت و قابل‌بهبود را بنویسید؛ این دیدگاه شما کنار نمره ثبت می‌شود و در جدول سابقه نمایش داده می‌گردد."></app-help-tip></h4>
          <button class="btn btn-secondary btn-sm" type="button" (click)="autoFillChecklist()">
            پیشنهاد خودکار از متن
          </button>
          <app-help-tip text="بر اساس پر بودن بخش‌های گزارش، تیک‌ها را پیش‌پر می‌کند؛ سپس خودتان بازبینی کنید و تیک‌های نادرست را بردارید." />
        </div>
        <small class="hint" style="display: block; margin-bottom: 8px">
          کتاب: گزارش کامل = عنوان + خلاصه + بدنه + توصیه‌ها. این چهار تیک، دیدۀ خودِ توست، نه ماشین.
        </small>
        <div class="ec-grid">
          <label *ngFor="let s of evalSections" class="ec-item" [title]="s.hint">
            <input
              type="checkbox"
              [checked]="checklist().sections[s.key]"
              (change)="setSection(s.key, $event)"
            />
            {{ s.label }}
          </label>
        </div>
        <div class="field">
          <label>نقطۀ قوت — چه چیزی خوب بود؟ <app-help-tip text="یک یا دو مورد از نقاط قوت گزارش را بنویسید؛ مربی همین بازخورد مثبت را در اعلان خودش می‌بیند."></app-help-tip></label>
          <textarea
            rows="2"
            [maxlength]="checklistTextMax"
            [ngModel]="checklist().strengths"
            (ngModelChange)="setChecklistText('strengths', $event)"
            name="ecStrengths"
          ></textarea>
        </div>
        <div class="field">
          <label>قابل بهبود — یک پیشنهاد عملی برای مربی <app-help-tip text="یک پیشنهاد مشخص و قابل‌اجرا بنویسید که گزارش بعدی بهتر شود؛ کلی‌گویی نکنید، مثلاً «برای هر متربی یک شاهد مثالی بیاور»."></app-help-tip></label>
          <textarea
            rows="2"
            [maxlength]="checklistTextMax"
            [ngModel]="checklist().improvements"
            (ngModelChange)="setChecklistText('improvements', $event)"
            name="ecImprovements"
          ></textarea>
        </div>
        <small class="hint">{{ checklistProgressText() }} • برای انتشار «نهایی»، نوشتن یکی از قوت یا قابل‌بهبود الزامی است (قانون ۱+۱).</small>
      </div>
      <div class="field">
        <label>وضعیت ارزیابی <app-help-tip text="«پیش‌نویس» یعنی هنوز قطعی نیست و فقط ذخیره می‌شود؛ «نهایی (تأیید گزارش)» یعنی گزارش را تأیید کرده‌اید و وضعیت گزارش هم تغییر می‌کند؛ «اصلاح‌شده» برای ارزیابی دوم پس از بازگردانی است."></app-help-tip></label>
        <select [(ngModel)]="evalStatus" name="evalStatus">
          <option value="DRAFT">پیش‌نویس</option>
          <option value="FINAL">نهایی (تأیید گزارش)</option>
          <option value="REVISED">اصلاح‌شده</option>
        </select>
      </div>
      <div style="display: flex; gap: 8px">
        <button class="btn btn-sm" [disabled]="busy()" (click)="saveEvaluation()">
          {{ editingEvalId() ? 'ذخیره ارزیابی' : 'ثبت ارزیابی' }}
        </button>
        <app-help-tip text="امتیازها، چک‌لیست و دیدگاه را روی سرور ذخیره می‌کند؛ اگر وضعیت «نهایی» باشد گزارش تأیید و برای مربی قابل مشاهده می‌شود، سپس فرم برای ارزیابی بعدی پاک می‌شود." />
        <button *ngIf="editingEvalId()" class="btn btn-secondary btn-sm" (click)="resetEvalForm()">
          آغاز ارزیابی جدید
        </button>
        <app-help-tip text="ویرایش ارزیابی قبلی را رها می‌کند و فرم را برای ثبت یک ارزیابی تازه پاک می‌کند؛ ارزیابی قبلی روی سرور دست‌نخورده می‌ماند." />
      </div>
    </div>

    <div class="card" style="margin-top: 16px" *ngIf="evaluations().length > 0">
      <h3 class="card-title">سابقه ارزیابی <app-help-tip text="فهرست همهٔ ارزیابی‌های انجام‌شده با نمره وزنی، تاریخ، وضعیت و خلاصۀ چک‌لیست بازبین؛ دکمۀ «ویرایش» هر ردیف، همان ارزیابی را دوباره در فرم بالا باز می‌کند تا اصلاحش کنید."></app-help-tip></h3>
      <p class="hint" *ngIf="evalSummary()" style="margin-top: 0">
        نمرهٔ وزنی: <strong>{{ evalSummary()!.weightedPercent | number: '1.0-1' }}٪</strong>
        • از {{ evalSummary()!.scoredCount }} ارزیابی‌شده از مجموع {{ evalSummary()!.criteriaCount }} معیار
      </p>
      <table class="lp-table">
        <thead>
          <tr>
            <th>ارزیاب</th>
            <th>تاریخ</th>
            <th>وضعیت</th>
            <th>دیدگاه کلی</th>
            <th>بازبینی</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let e of evaluations()">
            <td>{{ e.evaluator?.name ?? '—' }}</td>
            <td>{{ formatDate(e.updatedAt) }}</td>
            <td>
              <span class="badge">{{ e.status }}</span>
            </td>
            <td>{{ e.overallComment || '—' }}</td>
            <td>{{ describeChecklist(e.checklist) || '—' }}</td>
            <td>
              <button *ngIf="canEvaluate()" class="btn btn-secondary btn-sm" (click)="editEvaluation(e)">ویرایش</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <app-revision-history *ngIf="canSeeHistory()" [revisions]="revisions()"></app-revision-history>

    <app-comments *ngIf="report()" [targetType]="'report'" [targetId]="id()"></app-comments>
  `
})
export class ReportDetailComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly statusLabel = statusLabelFn;
  readonly planTypeLabel = planTypeLabelFn;
  readonly reportPatternLabel = reportPatternLabelFn;
  readonly reportStyleLabel = reportStyleLabelFn;
  readonly formatDate = formatDateFn;

  readonly id = signal<number>(0);
  readonly report = signal<DailyReport | null>(null);
  readonly criteria = signal<EvaluationCriteria[]>([]);
  readonly evaluations = signal<Evaluation[]>([]);
  readonly evalSummary = signal<EvaluationSummary | null>(null);
  readonly scores = signal<Record<number, number | undefined>>({});
  readonly editingEvalId = signal<number | null>(null);
  readonly returnMode = signal(false);
  readonly busy = signal(false);
  readonly pdfBusy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly quranRefs = signal<string[]>([]);
  readonly hadithRefs = signal<string[]>([]);
  readonly aiBusy = signal(false);
  readonly aiResult = signal<AiEvaluateResult | null>(null);
  readonly revisions = signal<DocumentRevision[]>([]);

  overallComment = '';
  evalStatus = 'DRAFT';
  returnComment = '';

  /** چک‌لیست بازبین ارزیاب (قدم ۵ سند): چهار بخش + نقطۀ قوت + قابل بهبود */
  readonly evalSections = EVAL_SECTIONS;
  readonly checklistTextMax = CHECKLIST_TEXT_MAX;
  readonly checklist = signal<EvalChecklist>(emptyEvalChecklist());

  readonly describeChecklist = describeEvalChecklist;

  setSection(key: EvalSectionKey, event: Event): void {
    const checked = (event.target as HTMLInputElement | null)?.checked ?? false;
    this.checklist.update((c) => ({ ...c, sections: { ...c.sections, [key]: checked } }));
  }

  setChecklistText(field: 'strengths' | 'improvements', value: string): void {
    this.checklist.update((c) => ({ ...c, [field]: value ?? '' }));
  }

  /** تیک‌ها را از همان سنجش ماشینی قدم ۳ پیش‌پر می‌کند؛ متن‌های قوت/بهبود دست نمی‌خورد. */
  autoFillChecklist(): void {
    const r = this.report();
    if (!r) return;
    const sections = suggestSections({
      subject: r.subject ?? '',
      summary: r.summary ?? '',
      content: r.content ?? '',
      recommendations: r.recommendations ?? ''
    });
    this.checklist.update((c) => ({ ...c, sections }));
    const { done, total } = evalChecklistProgress({ ...emptyEvalChecklist(), sections });
    this.info.set(
      done === total
        ? 'چهار بخش پر به نظر می‌رسد؛ خودت هم تأیید کن و اگر جایی ایراد دارد تیک را بردار.'
        : `${done} از ${total} بخش کامل دیده شد — بقیه را خودت قضاوت کن.`
    );
  }

  checklistProgressText(): string {
    const { done, total } = evalChecklistProgress(this.checklist());
    return done === total
      ? `✓ هر ${done} بخش بازبینی شد`
      : `${done} از ${total} بخش بازبینی شد (نمره دادن به جای خواندنِ ساختار نباشد)`;
  }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.id.set(id);
    this.load();
  }

  canEvaluate(): boolean {
    return this.auth.canEvaluate();
  }

  canEdit(): boolean {
    const r = this.report();
    const u = this.auth.user();
    if (!r || !u) return false;
    // «اصلاح سند»: نویسنده (پیش‌نویس/بازگردانده‌شده) یا مدیر (شعبۀ خودش / ستاد) — بکند هم راستی می‌کند
    if (this.auth.canApprove()) return true;
    return r.instructorId === u.id && (r.status === 'DRAFT' || r.status === 'RETURNED');
  }

  canReturn(): boolean {
    const r = this.report();
    // بازگردانی = «خط اداری» (هم‌قرارداد بکند: branch_manager/branch_exec/manager/admin)
    return !!r && this.auth.canApprove() && (r.status === 'SUBMITTED' || r.status === 'UNDER_REVIEW');
  }

  /** علامت «گزارش الگو» فقط با تأیید مدیران (branch_manager به بالا) */
  canManage(): boolean {
    return this.auth.canApprove();
  }

  /** تاریخچۀ ویرایش: نویسنده یا مدیر (بکند هم راستی می‌کند) */
  canSeeHistory(): boolean {
    const r = this.report();
    const u = this.auth.user();
    if (!r || !u) return false;
    return r.instructorId === u.id || this.auth.isStaff();
  }

  readonly markMode = signal(false);
  modelNote = '';

  toggleModel(): void {
    const r = this.report();
    if (!r) return;
    if (r.isModel) {
      this.busy.set(true);
      this.error.set(null);
      this.auth.toggleReportModel(r.id, null).subscribe({
        next: (res) => {
          this.busy.set(false);
          this.info.set(res.message);
          this.load();
        },
        error: (err) => this.fail(err)
      });
      return;
    }
    this.modelNote = '';
    this.markMode.set(true);
  }

  confirmMark(): void {
    const r = this.report();
    if (!r) return;
    this.busy.set(true);
    this.error.set(null);
    this.auth.toggleReportModel(r.id, this.modelNote.trim() || null).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.markMode.set(false);
        this.info.set(res.message + ' نویسنده با یک اعلان خبردار می‌شود.');
        this.load();
      },
      error: (err) => this.fail(err)
    });
  }

  /** ساختارِ الگو به فرم گزارش جدید؛ متن کپی نمی‌شود (نام متربی در بدنه است). */
  takeStructure(): void {
    const r = this.report();
    if (!r) return;
    putStructureSeed(r);
    this.router.navigate(['/reports/new']);
  }

  load(): void {
    const id = this.id();
    this.auth.getReport(id).subscribe({
      next: (r) => {
        this.report.set(r);
        this.quranRefs.set(parseJsonList(r.quranRefs));
        this.hadithRefs.set(parseJsonList(r.hadithRefs));
      },
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت گزارش')
    });
    this.auth.getCriteria('REPORT').subscribe({
      next: (c) => this.criteria.set(c),
      error: () => this.criteria.set([])
    });
    this.auth.getEvaluations('report', id).subscribe({
      next: (res) => this.evaluations.set(res.evaluations ?? []),
      error: () => this.evaluations.set([])
    });
    this.auth.getEvaluationSummary('report', id).subscribe({
      next: (s) => this.evalSummary.set(s),
      error: () => this.evalSummary.set(null)
    });
    this.auth.getReportRevisions(id).subscribe({
      next: (revs) => this.revisions.set(revs ?? []),
      error: () => this.revisions.set([])
    });
  }

  setScore(id: number, value: number): void {
    this.scores.update((s) => ({ ...s, [id]: value }));
  }

  runAiEvaluate(): void {
    const id = this.id();
    this.aiBusy.set(true);
    this.aiResult.set(null);
    this.error.set(null);
    this.auth.aiEvaluate('report', id).subscribe({
      next: (res) => {
        this.aiBusy.set(false);
        this.aiResult.set(res);
        this.applyAiScores(res);
      },
      error: (err) => {
        this.aiBusy.set(false);
        this.error.set((err as { error?: { message?: string } })?.error?.message ?? 'خطا در ارزیابی هوشمند');
      }
    });
  }

  private applyAiScores(res: AiEvaluateResult): void {
    if (!res.suggestedScores) return;
    const updates: Record<number, number> = {};
    for (const c of this.criteria()) {
      const raw = res.suggestedScores[String(c.id)];
      if (raw === undefined || raw === null) continue;
      const value = Number(raw);
      if (Number.isNaN(value)) continue;
      // AI now returns a 0-100 quality score (higher = better), matching the form.
      updates[c.id] = Math.round(Math.min(Math.max(value, 0), 100));
    }
    if (Object.keys(updates).length > 0) {
      this.scores.update((s) => ({ ...s, ...updates }));
    }
    if (res.suggestedComment) {
      this.overallComment = res.suggestedComment;
    }
  }

  editEvaluation(e: Evaluation): void {
    const record = parseJsonRecord(e.scores);
    this.scores.set(
      Object.fromEntries(Object.entries(record).map(([k, v]) => [Number(k), typeof v === 'number' ? v : 0]))
    );
    this.overallComment = e.overallComment ?? '';
    this.checklist.set(parseEvalChecklist(e.checklist) ?? emptyEvalChecklist());
    this.evalStatus = e.status;
    this.editingEvalId.set(e.id);
  }

  resetEvalForm(): void {
    this.scores.set({});
    this.overallComment = '';
    this.checklist.set(emptyEvalChecklist());
    this.evalStatus = 'DRAFT';
    this.editingEvalId.set(null);
  }

  saveEvaluation(): void {
    const id = this.id();
    const scoresJson = JSON.stringify(this.scores());
    const checklistJson = serializeEvalChecklist(this.checklist());
    // قانون ۱+۱ (هم‌قرارداد بکند): انتشار نهاییِ چک‌لیست بدون حتی یک متن مجاز نیست.
    if (this.evalStatus === 'FINAL' && checklistJson && !isOnePlusOneSatisfied(this.checklist())) {
      this.error.set('برای انتشار ارزیابی، حداقل یکی از «نقطۀ قوت» یا «قابل بهبود» را بنویسید؛ ارزیابیِ بدون کلام، تأییدِ بی‌دلیل است.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    if (this.editingEvalId()) {
      this.auth
        .updateEvaluation(this.editingEvalId()!, {
          scores: scoresJson,
          overallComment: this.overallComment || null,
          checklist: checklistJson,
          status: this.evalStatus as 'DRAFT' | 'FINAL' | 'REVISED'
        })
        .subscribe({
          next: () => this.onSaved(),
          error: (err) => this.fail(err)
        });
    } else {
      this.auth
        .createEvaluation({
          targetType: 'report',
          targetId: id,
          scores: scoresJson,
          overallComment: this.overallComment || null,
          checklist: checklistJson,
          status: this.evalStatus
        })
        .subscribe({
          next: () => this.onSaved(),
          error: (err) => this.fail(err)
        });
    }
  }

  doReturn(): void {
    this.busy.set(true);
    this.error.set(null);
    this.auth.returnReport(this.id(), this.returnComment || null).subscribe({
      next: () => {
        this.busy.set(false);
        this.returnMode.set(false);
        this.returnComment = '';
        this.info.set('گزارش بازموردانده شد.');
        this.load();
      },
      error: (err) => this.fail(err)
    });
  }

  downloadPdf(): void {
    const r = this.report();
    if (!r) return;
    this.pdfBusy.set(true);
    this.auth.downloadReportPdf(this.id()).subscribe({
      next: (blob) => {
        saveBlob(blob, `report-${r.id}.pdf`);
        this.pdfBusy.set(false);
      },
      error: () => {
        this.pdfBusy.set(false);
        this.error.set('دریافت PDF ناموفق بود.');
      }
    });
  }

  downloadWord(): void {
    const r = this.report();
    if (!r) return;
    this.pdfBusy.set(true);
    this.auth.downloadReportDocx(this.id()).subscribe({
      next: (blob) => {
        saveBlob(blob, `report-${r.id}.docx`);
        this.pdfBusy.set(false);
      },
      error: (err) => {
        this.pdfBusy.set(false);
        this.error.set((err as { message?: string })?.message ?? 'دریافت Word ناموفق بود.');
      }
    });
  }

  private onSaved(): void {
    this.busy.set(false);
    this.info.set('ارزیابی ذخیره شد.');
    this.resetEvalForm();
    this.load();
  }

  private fail(err: unknown): void {
    this.busy.set(false);
    this.error.set((err as { error?: { message?: string } })?.error?.message ?? 'خطا در عملیات');
  }
}
