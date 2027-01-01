import { CommonModule } from '@angular/common';
import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { OfflineQueueService } from '../../core/services/offline-queue.service';
import { FeedbackUiService } from '../../core/services/feedback-ui.service';
import { extractDocText } from '../../core/utils/docx';
import { prefillFromText, REPORT_RULES } from '../../core/utils/text-prefill';
import { pickSituationalQuote, pickTerm, quoteSituationFrom, REPORT_BENEFITS } from '../../core/utils/motivation';
import { addJournalEntry, latestJournalFor, type JournalEntry } from '../../core/utils/journal';
import { speechSupported, SpeechSession, startSpeech } from '../../core/utils/speech';
import { localOcr } from '../../core/utils/ocr';
import { JalaliDateInputComponent } from '../../shared/jalali-date-input.component';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { localTodayIso, toFaDigits } from '../../core/utils/jalali';
import {
  DEFAULT_REPORT_PATTERN,
  DEFAULT_REPORT_STYLE,
  planTypeOptions as buildPlanTypeOptions,
  reportPatternOptions as buildReportPatternOptions,
  reportStyleOptions as buildReportStyleOptions
} from '../../core/utils/labels';
import { reviewReport, reviewScore, type ReportCheck } from '../../core/utils/report-review';
import { applyStructureSeed, takeStructureSeed } from '../../core/utils/report-structure';
import { Branch, CreateReportPayload, DailyReport, TargetStatus } from '../../core/models/morabbi.models';

interface ReportForm {
  branchId: number | null;
  date: string;
  subject: string;
  summary: string;
  reportPattern: string;
  reportStyle: string;
  content: string;
  recommendations: string;
  audience: string;
  attendeesCount: number;
  quranRefs: string;
  hadithRefs: string;
  challenges: string;
  solutions: string;
  pedagogicalNotes: string;
  transcriptionSource: string;
  transcriptionConfidence: number | null;
  planType: string;
  approach: string;
  traineeCount: number;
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

const emptyForm = (): ReportForm => ({
  branchId: null,
  // ponytail: localTodayIso — toISOString نزدیک نیمه‌شبِ تهران روزِ دیروز را پیش‌فرض می‌کند
  date: localTodayIso(),
  subject: '',
  summary: '',
  // پیش‌فرض بر اساس کتاب: گزارش روزانه بر پایۀ تقدّمِ زمانی، با سبک توصیفی (پایۀ سبک‌های دیگر)
  reportPattern: DEFAULT_REPORT_PATTERN,
  reportStyle: DEFAULT_REPORT_STYLE,
  content: '',
  recommendations: '',
  audience: '',
  attendeesCount: 0,
  quranRefs: '',
  hadithRefs: '',
  challenges: '',
  solutions: '',
  pedagogicalNotes: '',
  transcriptionSource: 'MANUAL',
  transcriptionConfidence: null,
  planType: 'daily',
  approach: '',
  traineeCount: 0,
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
  selector: 'app-report-form',
  imports: [CommonModule, FormsModule, JalaliDateInputComponent, HelpTipComponent],
  styles: [
    `
      .autosave-chip { font-size: 12px; color: #2e7d32; margin-top: 4px; }
      .why-card { background: #fbf9f4; }
      .why-quote { font-size: 14px; line-height: 1.9; }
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
      .check-list { list-style: none; margin: 6px 0 0; padding: 0; font-size: 13px; line-height: 2.1; }
      .check-list .ck-ok { color: #2e7d32; }
      .check-list .ck-warn { color: #e65100; }
      .check-score { font-weight: 400; font-size: 12px; color: var(--lp-muted, #8a8578); margin-inline-start: 6px; }
    `,
  ],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">{{ editId() ? 'ویرایش گزارش' : 'یادداشت این هفتهٔ حلقه' }}</h1>
        <p class="hint" *ngIf="!editId()">برای ثبت سریع‌تر می‌توانید از قالب آماده استفاده کنید.</p>
        <p class="autosave-chip" *ngIf="autoSavedAt()">✓ پیش‌نویس خودکار ذخیره شد ({{ autoSavedAt() }})</p>
      </div>
      <div class="toolbar" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <button type="button" class="btn btn-secondary btn-sm" (click)="toggleSimple()">
          {{ simple() ? 'نمایش همهٔ کادرها' : 'حالت ساده (کادرهای اصلی)' }}
        </button>
        <app-help-tip text="بین حالت ساده و کامل جابه‌جا می‌شوید. در حالت ساده فقط کادرهای اصلی (موضوع، تاریخ، خلاصه، متن گزارش، توصیه‌ها، چالش‌ها) می‌مانند. انتخاب شما ذخیره می‌شود." />
        <button *ngIf="!editId()" type="button" class="btn btn-secondary btn-sm" (click)="copyFromLast()">
          📋 از روی آخرین گزارش
        </button>
        <app-help-tip *ngIf="!editId()" text="تنظیمات ثابت آخرین گزارش (الگو، سبک، نوع دوره، رویکرد، مخاطبان، تعدادها و شعبه) را برمی‌دارد تا ساختار بین گزارش‌ها یکدست بماند؛ متن گزارش کپی نمی‌شود چون نام متربی‌ها در آن هست." />
        <button *ngIf="!editId()" type="button" class="btn btn-secondary btn-sm" (click)="copyFromLastSession()">
          🗓 از روی آخرین جلسه
        </button>
        <app-help-tip *ngIf="!editId()" text="استخوان‌بندی را از آخرین جلسۀ ثبت‌شده می‌گیرد: موضوع جلسه، تعداد حاضرین، دستور جلسه، تصمیم‌ها و پیگیری‌ها به کادرها می‌آید؛ روایت خودتان را رویش بنویسید." />
        <ng-container *ngIf="!editId()">
          <button type="button" class="btn btn-secondary btn-sm" (click)="applyTemplate('daily')">قالب روزانه</button>
          <app-help-tip text="یک پیش‌نویس گزارش روزانه می‌سازد: عنوان، خلاصه و چند سرخط آماده در کادرهای خالی می‌گذارد. چیزی که خودتان نوشته‌اید تغییر نمی‌کند." />
          <button type="button" class="btn btn-secondary btn-sm" (click)="applyTemplate('session')">قالب جلسه</button>
          <app-help-tip text="پیش‌نویس گزارش جلسه با سرخط‌های آماده (روند جلسه، ارائه، بحث، جمع‌بندی) در کادرهای خالی می‌نشاند. کادرهای پُر دست‌نخورده می‌مانند." />
          <button type="button" class="btn btn-secondary btn-sm" (click)="applyTemplate('weekly')">قالب هفتگی</button>
          <app-help-tip text="پیش‌نویس گزارش هفتگی با ساختار دستاوردها/چالش‌ها/راهکارها و سبک تحلیلی آماده می‌کند؛ مناسب جمع‌بندی پایان هفته." />
        </ng-container>
      </div>
    </div>

    <!-- انگیزه: نقل روز + چرایی (فواید گزارش، نزدیک‌شده به زبان کتاب) -->
    <div class="card why-card" style="margin-top: 12px">
      <div class="why-quote">{{ quote().text }} <span class="why-src">— {{ quote().source }}</span></div>
      <div class="why-term">📖 واژۀ تربیتی امروز: «{{ term().term }}» — {{ term().meaning }}</div>
      <button type="button" class="why-toggle" (click)="toggleWhy()" title="باز و بسته کردن فهرست فایده‌های گزارش‌نویسی">
        {{ whyOpen() ? '▾ بستن «چرا گزارش می‌نویسیم؟»' : '▸ چرا اصلاً گزارش می‌نویسیم؟' }}
      </button>
      <ul class="why-list" *ngIf="whyOpen()">
        <li *ngFor="let b of benefits()">{{ b }}</li>
      </ul>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <form (ngSubmit)="$event.preventDefault()" *ngIf="ready(); else loading">
      <div class="card">
        <h3 class="card-title">مشخصات اصلی</h3>
        <div class="grid-2">
          <div class="field">
            <label>موضوع * <app-help-tip text="یک خط بنویسید چه خبر است؛ مثلاً «جلسه هفتگی — بحث حجاب» یا «روز سخت؛ دو غیبت». تنها کادر اجباری همین است و در فهرست گزارش‌ها نمایش داده می‌شود."></app-help-tip></label>
            <input name="subject" [(ngModel)]="form.subject" required />
          </div>
          <div class="field">
            <label>تاریخ <app-help-tip text="تاریخ وقوع را با سه‌کادر شمسی انتخاب کنید؛ پیش‌فرض روی «امروز» است. اگر دیروز را یادداشت می‌کنید، تاریخ را اصلاح کنید تا در گزارش‌های ماهانه جا نیفتد."></app-help-tip></label>
            <app-jalali-date [iso]="form.date" (isoChange)="form.date = $event" />
          </div>
        </div>
        <div class="field" *ngIf="showBranch">
          <label>شعبه <app-help-tip text="گزارش مربوط به کدام شعبه است؟ فقط مدیران این کادر را می‌بینند؛ مربی خودشکار به شعبۀ خودش وصل است."></app-help-tip></label>
          <select name="branchId" [(ngModel)]="form.branchId">
            <option [ngValue]="null">انتخاب کنید</option>
            <option *ngFor="let b of branches()" [ngValue]="b.id">{{ b.name }}</option>
          </select>
        </div>
        <div class="field">
          <label>خلاصه <app-help-tip text="در یک دو خط بگویید چه شد و نتیجه چه بود؛ اولین چیزی که مدیر می‌خواند همین است. اگر متن بلندی دارید و حوصلۀ خلاصه ندارید، متن بدون تیترِ واردشده اینجا می‌نشیند."></app-help-tip></label>
          <textarea name="summary" [(ngModel)]="form.summary"></textarea>
        </div>
        <div class="grid-2">
          <div class="field">
            <label>الگوی گزارش <app-help-tip text="چیدمان بخش‌های گزارش را مشخص می‌کند: بر پایۀ تقدّم زمانی (ساعت‌به‌ساعت)، موضوعی، یا مسئله‌محور. اگر نمی‌دانید، همان پیش‌فرض کتاب (تقدّم زمانی) را نگه دارید."></app-help-tip></label>
            <select name="reportPattern" [(ngModel)]="form.reportPattern">
              <option *ngFor="let o of reportPatternOptions; trackBy: trackOpt" [value]="o.value">{{ o.label }}</option>
            </select>
            <p class="hint">چیدمان بخش‌های گزارش (کتاب: گزارش روزانه بر پایۀ تقدّمِ زمانی)</p>
          </div>
          <div class="field">
            <label>سبک گزارش <app-help-tip text="زاویۀ نگاه شما به وقایع: توصیفی = فقط ثبت دقیق آنچه شد؛ تحلیلی = چرا این‌طور شد؛ تجویزی = چه باید کرد. سبک‌های پیشرفته بر پایۀ توصیف ساخته می‌شوند، پس اگر تازه‌کارید «توصیفی» را نگه دارید."></app-help-tip></label>
            <select name="reportStyle" [(ngModel)]="form.reportStyle">
              <option *ngFor="let o of reportStyleOptions; trackBy: trackOpt" [value]="o.value">{{ o.label }}</option>
            </select>
            <p class="hint">توصیفی = ثبت دقیق وقایع؛ تحلیلی/انتقادی/تجویزی بر پایۀ آن ساخته می‌شود</p>
          </div>
        </div>
      </div>

      <!-- بازخورد #۷: واردکردن متن گزارش از فایل ورد/متن -->
      <div class="card" style="margin-top: 16px">
        <h3 class="card-title">واردکردن متن (فایل ورد یا متن آماده)</h3>
        <p class="hint">
          فایل <strong>.docx</strong> یا متن گزارش را بدهید تا کادرهای خالی از روی تیترها
          (خلاصه، شرح، چالش‌ها، راهکارها، پیشنهادها و…) پیش‌پر شود. کادرهای پرشده تغییر نمی‌کنند.
        </p>
        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center">
          <button type="button" class="btn btn-secondary btn-sm" [disabled]="importBusy()" (click)="fileInput.click()">
            {{ importBusy() ? 'در حال خواندن…' : '📂 انتخاب فایل ورد/متن' }}
          </button>
          <app-help-tip text="فایل گزارش را انتخاب کنید تا متنش خوانده و کادرهای خالی از روی تیترها پر شوند. فرم‌های پشتیبانی‌شده: ‏.docx (ورد)، ‏.txt و ‏.md. کادرهای پُر دست‌نخورده می‌مانند." />
          <input #fileInput type="file" accept=".docx,.txt,.md" style="display:none" (change)="onDocxFile($event)" />
        </div>
        <div class="field" style="margin-top: 10px">
          <label>یا متن را همین‌جا بچسبانید <app-help-tip text="متن گزارش (مثلاً یادداشت‌های گوشی) را اینجا بچسبانید؛ از روی تیترهای آشنا پر می‌شود و تکه‌ای که تیتر ندارد در اولین کادر خالی (شرح فعالیت‌ها) می‌نشیند."></app-help-tip></label>
          <textarea name="importText" rows="5" [(ngModel)]="importText" placeholder="متن گزارش را از فایل ورد کپی کنید…"></textarea>
          <button type="button" class="btn btn-sm" style="margin-top:6px" [disabled]="!importText.trim()" (click)="applyImportText()">
            پیش‌پرکردن از متن بالا
          </button>
          <app-help-tip text="متن بالا را بین کادرهای خالی تقسیم می‌کند و پیامی نشان می‌دهد که چه پر شده؛ پیش از ثبت نهایی یک نگاه بیندازید و مرتبش کنید." />
        </div>
      </div>

      <div class="card" style="margin-top: 16px">
        <h3 class="card-title">محتوا</h3>
        <div class="field">
          <div class="alert alert-info" *ngIf="audioQueueMsg()">{{ audioQueueMsg() }}</div>
          <div *ngIf="voiceOk()" class="audio-tips" style="background:#f0f7f4;border:1px solid #cfe3da;border-radius:10px;padding:8px 12px;margin-bottom:8px">
            <div style="font-weight:700;font-size:13px;margin-bottom:4px">🎧 برای تبدیل دقیق‌تر، پیش از ضبط/بارگذاری:</div>
            <ul style="margin:0;padding-inline-start:20px;font-size:12.5px;line-height:2">
              <li>نزدیک میکروفون (حدود ۱۰–۱۵ سانتی‌متر) و با صدای بلند و واضح صحبت کنید.</li>
              <li>محیط را ساکت نگه دارید؛ موسیقی، تلویزیون و صدای پس‌زمینه دقت را به‌شدت کم می‌کند.</li>
              <li>حداکثر ۱۵ دقیقه؛ فایل‌های بلند را به چند بخش تقسیم کنید.</li>
              <li>متنِ تبدیل‌شده یک «پیشنویس» است — حتماً یک‌بار بخوانید و اصلاح کنید، سپس ثبت نهایی.</li>
            </ul>
          </div>
          <div class="label-row">
            <label>متن گزارش <app-help-tip text="بدنۀ گزارش: آنچه در جلسه/روز گذشت را با جزئیات تعریف کنید — حرف‌های مهم بچه‌ها، واکنش‌ها، اتفاقات غیرمنتظره. هرچه دقیق‌تر بنویسید، ارزیاب و خودِ فردای شما بیشتر بهره می‌برید."></app-help-tip></label>
            <span style="display: flex; gap: 6px; flex-wrap: wrap; align-items: center">
              <button
                *ngIf="voiceOk()"
                type="button"
                class="voice-btn"
                [class.rec]="listening()"
                (click)="toggleVoice('content')"
              >
                {{ listening() ? '🔴 در حال شنیدن… (برای توقف بزنید)' : '🎙 گفتار به متن' }}
              </button>
              <app-help-tip *ngIf="voiceOk()" text="بلند صحبت کنید؛ حرف‌هایتان تبدیل به متن می‌شود و به انتهای کادر اضافه می‌گردد. دوباره زدن = توقف." />
              <button type="button" class="voice-btn" [disabled]="aiBusy()" (click)="audioFile.click()">
                {{ aiBusy() === 'audio' ? '⏳ در حال تبدیل…' : '📁 صوت به متن' }}
              </button>
              <app-help-tip text="فایل صوتی ضبط‌شده (mp3، wav، m4a و…) را به هوش مصنوعی می‌دهد تا متنش را بنویسد و به انتهای کادر اضافه کند؛ حداکثر حجم ۲۵ مگابایت." />
              <button type="button" class="voice-btn" [disabled]="aiBusy()" (click)="imgFile.click()">
                {{ aiBusy() === 'ocr' ? (ocrLocal() ? '⏳ خواندن محلی ' + ocrPct() + '٪…' : '⏳ در حال خواندن…') : '🖼 خواندن تصویر' }}
              </button>
              <app-help-tip text="از یادداشت دست‌خط یا تخته عکس بگیرید؛ متن داخل تصویر خوانده (OCR) و به کادر اضافه می‌شود. اگر سرویس هوش مصنوعی سرور در دسترس نباشد، خواندن به‌صورت محلی در مرورگر انجام می‌شود (رایگان، ولی روی دست‌خط فارسی ضعیف — متن را بازبینی کنید). حداکثر حجم ۱۰ مگابایت." />
            </span>
            <input
              #audioFile
              type="file"
              accept="audio/*,.wav,.mp3,.m4a,.ogg,.flac,.webm"
              hidden
              (change)="onAiFile($event, 'audio')"
            />
            <input #imgFile type="file" accept="image/*" hidden (change)="onAiFile($event, 'ocr')" />
          </div>
          <textarea name="content" [(ngModel)]="form.content" rows="8"></textarea>
        </div>
        <div class="field">
          <label>توصیه‌ها <app-help-tip text="پیشنهادها و تصمیم‌هایی برای دفعۀ بعد؛ مثلاً «فلانی را بیشتر در گروه‌ها فعال کنم». این کادر بخشی از گزارش کامل کتاب است — خالی نگذاریدش."></app-help-tip></label>
          <textarea name="recommendations" [(ngModel)]="form.recommendations"></textarea>
        </div>
        <div class="grid-2" *ngIf="!simple()">
          <div class="field">
            <label>مخاطبان <app-help-tip text="این گزارش را چه کسی می‌خواند؟ مثلاً «مدیر حلقه»، «مسئول شعبه»، «خودم برای بازاندیشی». کمک می‌کند لحن و جزئیات گزارش را درست انتخاب کنید."></app-help-tip></label>
            <input name="audience" [(ngModel)]="form.audience" />
          </div>
          <div class="field">
            <label>تعداد حاضرین <app-help-tip text="چند نفر در جلسه/فعالیت حاضر بودند؛ عدد وارد کنید. با دکمۀ «🗓 از روی آخرین جلسه» خودکار از فهرست حاضرین جلسه پر می‌شود."></app-help-tip></label>
            <input name="attendeesCount" type="number" min="0" [(ngModel)]="form.attendeesCount" dir="ltr" />
          </div>
        </div>
        <div class="grid-2" *ngIf="!simple()">
          <div class="field">
            <label>ارجاعات قرآنی (با ویرگول جدا کنید) <app-help-tip text="آیاتی که در جلسه استفاده شد را با ویرگول جدا کنید؛ مثلاً «حجرات ۱۰، حج ۷۷». در جستجو و گزارش‌های محتوایی قابل‌استفاده است."></app-help-tip></label>
            <input name="quranRefs" [(ngModel)]="form.quranRefs" placeholder="سوره نوح آیه ۱، ..." />
          </div>
          <div class="field">
            <label>ارجاعات حدیثی (با ویرگول جدا کنید) <app-help-tip text="احادیث مورد استفاده (منبع + موضوع) را با ویرگول جدا کنید؛ مثلاً «مکارم اخلاق، ح۱۲۴»."></app-help-tip></label>
            <input name="hadithRefs" [(ngModel)]="form.hadithRefs" />
          </div>
        </div>
        <div class="field">
          <label>چالش‌ها <app-help-tip text="مشکلات و سختی‌های جلسه را صادقانه بنویسید: بی‌حوصلگی، بحث جنجالی، غیبت‌ها… ثبت چالش، نیمی از راه‌حل است و به ارزیاب شما دید واقعی می‌دهد."></app-help-tip></label>
          <textarea name="challenges" [(ngModel)]="form.challenges"></textarea>
        </div>
        <div class="field" *ngIf="!simple()">
          <label>راه‌حل‌ها <app-help-tip text="برای هر چالش بنویسید چه کرده‌اید یا چه خواهید کرد؛ این کادر جفتِ «چالش‌ها» است و گزارش شما را از درد‌ودل به تجربۀ قابل‌استفاده تبدیل می‌کند."></app-help-tip></label>
          <textarea name="solutions" [(ngModel)]="form.solutions"></textarea>
        </div>
        <div class="field" *ngIf="!simple()">
          <label>یادداشت‌های تربیتی <app-help-tip text="مشاهدۀ فردی‌تان از بچه‌ها: کی چه تغییری کرد، چه حرفی ماند، چه نکته‌ای برای مربی‌گری آینده‌تان دارید. جای شخصی‌تر از متن رسمی گزارش."></app-help-tip></label>
          <textarea name="pedagogicalNotes" [(ngModel)]="form.pedagogicalNotes"></textarea>
        </div>
      </div>

      <div class="card" *ngIf="!simple()" style="margin-top: 16px">
        <h3 class="card-title">مراحل اجرا</h3>
        <div class="field">
          <label>ارائه <app-help-tip text="یادداشت کنید در مرحلۀ ارائه چه دادید: مطلب، سؤال یا روایتی که بحث را باز کرد."></app-help-tip></label>
          <textarea name="stagePresentation" [(ngModel)]="form.stagePresentation"></textarea>
        </div>
        <div class="field">
          <label>تفکر <app-help-tip text="چه سؤال یا موضوعی برای فکر کردن دادید و چطور از وقت تفکر استفاده شد."></app-help-tip></label>
          <textarea name="stageThinking" [(ngModel)]="form.stageThinking"></textarea>
        </div>
        <div class="field">
          <label>بحث و گفت‌وگو <app-help-tip text="خلاصۀ بحث گروهی: چه حرف‌هایی زده شد، چه اختلاف‌نظری بود، چه کسی غافلگیر کرد."></app-help-tip></label>
          <textarea name="stageDiscussion" [(ngModel)]="form.stageDiscussion"></textarea>
        </div>
        <div class="field">
          <label>گزارش‌گیری <app-help-tip text="گزارش کدام گروه/فرد گرفته شد و خروجی‌اش چه بود."></app-help-tip></label>
          <textarea name="stageReporting" [(ngModel)]="form.stageReporting"></textarea>
        </div>
        <div class="grid-2">
          <div class="field">
            <label>گروهی — استقامت <app-help-tip text="وضعیت گروهی که آهسته‌تر پیش می‌روند: تکلیفشان چه بود و چطور همراهی شدند."></app-help-tip></label>
            <input name="groupEndurance" [(ngModel)]="form.groupEndurance" />
          </div>
          <div class="field">
            <label>گروهی — نیم‌سریع <app-help-tip text="وضعیت گروه متوسط؛ چه کردند و کجا گیر کردند."></app-help-tip></label>
            <input name="groupSemiSpeed" [(ngModel)]="form.groupSemiSpeed" />
          </div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label>گروهی — سریع <app-help-tip text="وضعیت گروهی که زودتر تمام کردند؛ تکلیف عمیق‌تر گرفتند یا نه."></app-help-tip></label>
            <input name="groupSpeed" [(ngModel)]="form.groupSpeed" />
          </div>
          <div class="field">
            <label>ارزیابی خود <app-help-tip text="به خودتان نمره بدهید: چه خوب بود، چه کم بود، بار بعد چه می‌کنید. همین چند خط، رشد مربی‌گری‌تان را قابل‌ردیاب می‌کند."></app-help-tip></label>
            <textarea name="evaluationSelf" [(ngModel)]="form.evaluationSelf"></textarea>
          </div>
        </div>
      </div>

      <div class="card" *ngIf="!simple()" style="margin-top: 16px">
        <h3 class="card-title">سایر</h3>
        <div class="grid-2">
          <div class="field">
            <label>منبع ترانسکریپشن <app-help-tip text="مشخص کنید متن گزارش چگونه تولید شده: «دستی» = خودتان تایپ/گفتار کردید؛ «هوش مصنوعی» = با دکمۀ «📁 صوت به متن» یا «🖼 خواندن تصویر» تبدیل شده. برای شفافیت کیفیت گزارش به کار می‌آید."></app-help-tip></label>
            <select name="transcriptionSource" [(ngModel)]="form.transcriptionSource">
              <option value="MANUAL">دستی</option>
              <option value="AI">هوش مصنوعی</option>
            </select>
          </div>
          <div class="field">
            <label>دقت ترانسکریپشن (۰ تا ۱) <app-help-tip text="تخمین شما از درست بودن متن تبدیل‌شده؛ ۱ = کامل درست، ۰٫۸ = حدوداً یک‌پنجمش نیاز به اصلاح دارد. اگر دستی نوشته‌اید، می‌توانید خالی بگذارید."></app-help-tip></label>
            <input
              name="transcriptionConfidence"
              type="number"
              step="0.05"
              min="0"
              max="1"
              [(ngModel)]="form.transcriptionConfidence"
              dir="ltr"
            />
          </div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label>نوع طرح <app-help-tip text="بازۀ زمانی‌ای که گزارش درباره‌اش است: روزانه، جلسه، هفتگی و… . با دکمه‌های «قالب» بالا هماهنگ می‌شود؛ دستی هم قابل تغییر است."></app-help-tip></label>
            <select name="planType" [(ngModel)]="form.planType">
              <option *ngFor="let o of planTypeOptions; trackBy: trackPlanType" [value]="o.value">{{ o.label }}</option>
            </select>
            <p class="hint">این گزارش برای چه دوره‌ای نوشته شده؟</p>
          </div>
          <div class="field">
            <label>رویکرد <app-help-tip text="رویکردی که در آن جلسه به کار بردید؛ مثلاً «پرسش‌وپاسخ» یا «قصه‌محور». یک دو کلمه کافی است."></app-help-tip></label>
            <input name="approach" [(ngModel)]="form.approach" />
          </div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label>تعداد فراگیران <app-help-tip text="کل جمع حلقه (حتی غایب‌ها) — با «تعداد حاضرین» فرق دارد که فقط حاضران امروز را می‌شمارد. در پیام اثر و آمار شعبه استفاده می‌شود."></app-help-tip></label>
            <input name="traineeCount" type="number" min="0" [(ngModel)]="form.traineeCount" dir="ltr" />
          </div>
          <div class="field">
            <label>وضعیت <app-help-tip text="«پیش‌نویس» = فقط خودتان می‌بینید و ارزیابی نمی‌شود؛ «ثبت‌شده» = نهایی و قابل‌مشاهده برای ارزیاب و مدیران. دکمه‌های پایین همین وضعیت را تعیین می‌کنند."></app-help-tip></label>
            <select name="status" [(ngModel)]="form.status">
              <option value="DRAFT">پیش‌نویس</option>
              <option value="SUBMITTED">ثبت‌شده</option>
            </select>
          </div>
        </div>
      </div>

      <!-- سنجش بر اساس کتاب: چهار بخش کامل + خلاصۀ کوتاه (أصول گزارش‌نویسی) -->
      <div class="card" *ngIf="!busy()" style="margin-top: 16px">
        <h3 class="card-title">
          سنجش گزارشت
          <small class="check-score">{{ scoreText() }} — چهار بخش کتاب</small>
        </h3>
        <ul class="check-list">
          <li *ngFor="let c of reportChecks()">
            <span [class]="c.ok ? 'ck-ok' : 'ck-warn'">{{ c.ok ? '✅' : '⚠️' }}</span> {{ c.text }}
          </li>
        </ul>
        <p class="hint">ثبات ساختار: دکمۀ «📋 از روی آخرین گزارش» بالا، الگو و سبک و ساختار همان گزارش را می‌آورد.</p>
      </div>

      <div style="display: flex; gap: 10px; margin-top: 18px; justify-content: flex-end; flex-wrap: wrap; align-items: center">
        <button type="button" class="btn btn-secondary" (click)="cancel()">انصراف</button>
        <app-help-tip text="بدون ذخیرۀ سروری به فهرست گزارش‌ها برمی‌گردید؛ پیش‌نویس خودکار محلی حفظ است و دفعۀ بعد ادامه می‌دهید." />
        <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="saveDraftLocal()" *ngIf="!editId()">💾 فعلاً همین؛ ادامه می‌دهم</button>
        <app-help-tip *ngIf="!editId()" text="وضعیت فعلی فرم را در همین مرورگر ذخیره می‌کند (روی سرور نه) تا بعداً از همان نقطه ادامه دهید؛ با بستن مرورگر هم نمی‌پرد." />
        <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="submitAs('DRAFT')">ذخیره پیش‌نویس</button>
        <app-help-tip text="گزارش با وضعیت «پیش‌نویس» روی سرور ذخیره می‌شود؛ فقط خودتان می‌بینیدش و هر وقت خواستید ثبت نهایی می‌کنید." />
        <button type="button" class="btn" [disabled]="busy()" (click)="submitAs('SUBMITTED')">{{ busy() ? 'در حال ذخیره...' : (editId() ? 'ذخیره تغییرات' : '✓ ثبت گزارش') }}</button>
        <app-help-tip text="ثبت نهایی با وضعیت «ثبت‌شده»؛ برای ارزیاب و مدیران قابل‌مشاهده می‌شود. بی‌اتصال هم نمی‌پرد — در صف ارسال می‌ماند و با آمدن اینترنت خودکار فرستاده می‌شود." />
      </div>
    </form>

    <!-- آیین ۳ خطی پایان: رضایتِ کار تمام‌شده + خامِ هفتهٔ بعد -->
    <div class="done-overlay" *ngIf="done()">
      <div class="done-card">
        <h3>✓ نوشته شد</h3>
        <p class="done-count" *ngIf="doneCount() !== null">این {{ toFa(doneCount()!) }}مین یادداشت شما در این ماه است.</p>
        <p class="done-impact" *ngIf="doneImpact()">{{ doneImpact() }}</p>
        <p class="done-prev" *ngIf="prevJournal() as pj">
          هفتۀ قبل نوشتی: «{{ pj.next || pj.better }}» — اگر محقق شد، آفرین؛ اگر نشد، همین‌جا نسخهٔ بهتری بنویس.
        </p>
        <p class="hint">اختیاری — ده ثانیه وقت بگذار؛ هفتهٔ بعد از همین‌جا ادامه می‌دهی:</p>
        <div class="field"><label>یک چیز که خوب بود <app-help-tip text="یک نکتهٔ مثبت از همین هفته ثبت کنید؛ هفتهٔ بعد به‌عنوان نقطۀ شروع پیش‌تان می‌گذارندش."></app-help-tip></label><input name="rg" [(ngModel)]="reflectGood" /></div>
        <div class="field"><label>یک چیز که بهتر شود <app-help-tip text="یک ایراد که می‌خواهید دفعۀ بعد کمترش کنید؛ همین سه خط دفتر بازاندیشی مربی را می‌سازد."></app-help-tip></label><input name="rb" [(ngModel)]="reflectBetter" /></div>
        <div class="field"><label>برای هفتهٔ بعد… <app-help-tip text="یک اقدام مشخص برای هفتهٔ بعد؛ دفعۀ بعد همینجا یادآوری می‌شود تا ببینید محقق شده یا نه."></app-help-tip></label><input name="rn" [(ngModel)]="reflectNext" /></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap;align-items:center">
          <button type="button" class="btn btn-secondary" (click)="finishJournal(false)">بی‌خیال، فقط برو</button>
          <app-help-tip text="بدون ثبت بازاندیشی به صفحۀ گزارش می‌روید؛ گزارش ثبت‌شدۀ شما دست‌نخورده است." />
          <button type="button" class="btn" (click)="finishJournal(true)">ثبت بازاندیشی و ادامه</button>
          <app-help-tip text="سه خط بالا را در دفتر بازاندیشی ذخیره می‌کند و به صفحۀ همان گزارش می‌رود." />
        </div>
      </div>
    </div>

    <ng-template #loading>
      <div class="card"><div class="empty">در حال بارگذاری...</div></div>
    </ng-template>
  `
})
export class ReportFormComponent implements OnInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly feedbackUi = inject(FeedbackUiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly offline = inject(OfflineQueueService);

  readonly editId = signal<number | null>(null);
  readonly ready = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  /** پیام وضعیت صف صوتی (مدل C) — درست بالای کنترل دریافت فایل صوتی نمایش داده می‌شود. */
  readonly audioQueueMsg = signal<string | null>(null);
  readonly branches = signal<Branch[]>([]);
  readonly showBranch = signal(false);
  // بازخورد #۷: حالت ساده + واردکردن ورد/متن
  readonly simple = signal(localStorage.getItem('morabbi.report.simple') === '1');
  readonly importBusy = signal(false);
  importText = '';
  form: ReportForm = emptyForm();

  // «نوع طرح»: کشوییِ برچسب‌فارسی. اگر مقدار کهنه‌ای در فهرست نبود، با برچسب «سایر: …» نگه داشته می‌شود.
  get planTypeOptions(): { value: string; label: string }[] {
    return buildPlanTypeOptions(this.form.planType);
  }
  trackPlanType(_: number, o: { value: string }): string {
    return o.value;
  }

  // «الگو/سبک گزارش»: همان مکانیزم کشویی فارسی — فهرست بسته بر اساس کتاب گزارش‌نویسی
  get reportPatternOptions(): { value: string; label: string }[] {
    return buildReportPatternOptions(this.form.reportPattern);
  }
  get reportStyleOptions(): { value: string; label: string }[] {
    return buildReportStyleOptions(this.form.reportStyle);
  }
  trackOpt(_: number, o: { value: string }): string {
    return o.value;
  }

  // ——— انگیزه (چرایی + نقل روز/وضعیت) ———
  readonly quote = signal(
    pickSituationalQuote('report', quoteSituationFrom(localStorage.getItem('morabbi.report.lastSubmit')))
  );
  readonly term = signal(pickTerm());
  readonly benefits = signal<string[]>(REPORT_BENEFITS);
  readonly whyOpen = signal(localStorage.getItem('morabbi.why.report') !== '0');
  toggleWhy(): void {
    const v = !this.whyOpen();
    this.whyOpen.set(v);
    localStorage.setItem('morabbi.why.report', v ? '1' : '0');
  }

  // ——— چابکی ———
  readonly autoSavedAt = signal<string | null>(null);
  private lastDraftJson = '';
  private autoTimer: ReturnType<typeof setInterval> | null = null;

  // ——— گفتار به متن ———
  readonly listening = signal(false);
  private speech: SpeechSession | null = null;
  voiceOk(): boolean {
    return speechSupported();
  }
  readonly toFa = toFaDigits;

  // ——— تبدیل فایل صوت/تصویر با AI سرور (server-side) ———
  readonly aiBusy = signal<null | 'audio' | 'ocr'>(null);
  /** حالت OCR محلی مرورگر (Tesseract.js) + درصد پیشرفت. */
  readonly ocrLocal = signal(false);
  readonly ocrPct = signal(0);

  onAiFile(ev: Event, kind: 'audio' | 'ocr'): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > (kind === 'ocr' ? 10 : 25) * 1024 * 1024) {
      this.error.set('حجم فایل بیش از حد مجاز است.');
      return;
    }
    this.aiBusy.set(kind);
    this.error.set(null);
    if (kind === 'ocr') {
      // اول سرور (کیفیت بهتر روی دست‌خط)؛ در خطا/متن خالی ← OCR محلی مرورگر (بازخورد: هیچ‌کس گیر نکند).
      this.auth.aiOcr(file).subscribe({
        next: (r) => {
          const text = (r.text ?? '').trim();
          if (text) {
            this.aiBusy.set(null);
            this.appendAiText(text);
          } else {
            this.runLocalOcr(file);
          }
        },
        error: (e) => {
          const st = e?.status;
          if (st === 401 || st === 403) {
            this.aiBusy.set(null);
            this.error.set(e?.error?.message ?? 'اجازۀ خواندن تصویر ندارید.');
            return;
          }
          this.runLocalOcr(file);
        }
      });
      return;
    }
    const req = this.auth.aiTranscribe(file);
    req.subscribe({
      next: (r) => {
        this.aiBusy.set(null);
        const text = (r.text ?? '').trim();
        if (!text) {
          this.error.set('متنی از فایل خوانده نشد.');
          return;
        }
        this.appendAiText(text);
      },
      error: (e) => {
        this.aiBusy.set(null);
        const st = e?.status;
        if (st === 401 || st === 403) {
          this.error.set(e?.error?.message ?? 'اجازۀ تبدیل فایل را ندارید.');
          return;
        }
        // مدل C: سرویس AI در دسترس نبود → فایل در صف worker محلی ثبت می‌شود تا هیچ‌کس گیر نکند.
        this.enqueueAudio(file);
      }
    });
  }

  /** مدل C (صف): فایل صوتی در صف سرور کَند تا worker محلی (nehzat-asr) آن را پردازش کند. */
  private enqueueAudio(file: File): void {
    this.auth.aiTranscribeQueue(file).subscribe({
      next: (r) => {
        const key = 'morabbi.asr.pending';
        const list = (JSON.parse(localStorage.getItem(key) ?? '[]') as string[]).filter((x) => x !== r.id);
        list.push(r.id);
        localStorage.setItem(key, JSON.stringify(list));
        this.audioQueueMsg.set(
          '✅ فایل صوتی در صف پردازش ثبت شد؛ به‌محض آماده‌شدن متن، خودکار به گزارش اضافه می‌شود.'
        );
        this.pollPendingAudio();
      },
      error: () => this.error.set('تبدیل فایل ناموفق بود و در صف هم ثبت نشد. دوباره امتحان کنید.')
    });
  }

  /** بررسی نمونه‌های صفِ کاربر؛ اگر worker یکی را پردازش کرده، متنش به گزارش اضافه می‌شود. */
  pollPendingAudio(): void {
    const key = 'morabbi.asr.pending';
    const list = JSON.parse(localStorage.getItem(key) ?? '[]') as string[];
    if (!list.length) return;
    list.forEach((id) =>
      this.auth.aiTranscribeResult(id).subscribe({
        next: (r) => {
          if (r.status === 'done' && r.text?.trim()) {
            this.appendAiText(r.text);
            this.audioQueueMsg.set('✅ متن فایل صوتی دریافت شد و به انتهای کادر گزارش اضافه شد.');
            localStorage.setItem(key, JSON.stringify(list.filter((x) => x !== id)));
          }
        },
        error: () => {}
      })
    );
  }

  /** OCR محلی در مرورگر با Tesseract.js — بدون سرور/کلید؛ روی دست‌خط فارسی ضعیف است. */
  private runLocalOcr(file: File): void {
    this.aiBusy.set('ocr');
    this.ocrLocal.set(true);
    this.ocrPct.set(0);
    this.info.set(
      'سرویس AI سرور در دسترس نبود؛ خواندن محلی در مرورگر شروع شد. توجه: روی دست‌خط فارسی ضعیف است — متن را حتماً بازبینی و اصلاح کنید.'
    );
    localOcr(file, (p) => {
      if (p.status === 'recognizing text') this.ocrPct.set(Math.round(p.progress * 100));
    })
      .then((text) => {
        if (text) {
          this.appendAiText(text);
          this.info.set('متن محلی خوانده شد — روی دست‌خط فارسی ضعیف است؛ کلمه‌های نادرست را اصلاح کنید.');
        } else {
          this.error.set('متنی از تصویر خوانده نشد (دست‌خط یا کیفیت عکس مناسب نبود).');
        }
      })
      .catch(() => this.error.set('خواندن محلی هم ناموفق بود. اینترنت لازم است و عکس واضح‌تر امتحان کنید.'))
      .finally(() => {
        this.aiBusy.set(null);
        this.ocrLocal.set(false);
      });
  }

  private appendAiText(text: string): void {
    const cur = this.form.content ?? '';
    this.form.content = (cur ? cur.replace(/\s*$/, '') + '\n\n' : '') + text;
  }

  toggleVoice(field: 'content'): void {
    if (this.listening()) {
      this.stopSpeech();
      return;
    }
    this.error.set(null);
    this.speech = startSpeech({
      onFinal: (t) => {
        const cur = (this.form[field] || '').trim();
        this.form[field] = cur ? `${cur} ${t}` : t;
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
  /** پیام اثر («برای N متربی…» + نام حلقه) به‌جای ریدایرکت سرد. */
  readonly doneImpact = signal<string | null>(null);
  /** آخرین بازاندیشیِ پیش از این ثبت — سکان دورۀ بعد. */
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
        kind: 'report',
        title: this.form.subject || 'گزارش',
        good: this.reflectGood.trim(),
        better: this.reflectBetter.trim(),
        next: this.reflectNext.trim()
      });
    }
    this.feedbackUi.nudgeWith('گزارش ذخیره شد؛ چیزی کم یا مبهم بود؟', {
      message: 'بازخورد دربارهٔ فرم گزارش: ',
      category: 'ux'
    });
    this.router.navigate(['/reports', this.doneId()]);
  }

  /** پرکردن fieldهای ثابت از آخرین گزارش (متن و موضوع و تاریخ عمداً کپی نمی‌شوند). */
  copyFromLast(): void {
    this.auth.getReports().subscribe({
      next: (list) => {
        const uid = this.auth.user()?.id;
        const mine = list
          .filter((r) => !this.auth.isStaff() || !uid || r.instructorId === uid)
          .sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt));
        const last = mine[0];
        if (!last) {
          this.info.set('گزارشی برای الگوگیری یافت نشد.');
          return;
        }
        const f = this.form;
        // «ثبات ساختار» (کتاب): الگو/سبکِ آخرین گزارش باید بتواند جای پیش‌فرضِ کتاب را بگیرد؛
        // ولی چیزی که کاربر خودش تایپ کرده، حفظ می‌ماند.
        const structuralKeys = ['reportPattern', 'reportStyle', 'planType', 'approach', 'audience'] as const;
        for (const k of structuralKeys) {
          const src = last[k as keyof DailyReport];
          if (typeof src !== 'string' || !src) continue;
          const cur = f[k];
          const isDefault =
            (k === 'reportPattern' && cur === DEFAULT_REPORT_PATTERN) ||
            (k === 'reportStyle' && cur === DEFAULT_REPORT_STYLE);
          if (!cur || isDefault) (f as unknown as Record<string, unknown>)[k] = src;
        }
        if (!f.attendeesCount && last.attendeesCount) f.attendeesCount = last.attendeesCount;
        if (!f.traineeCount && last.traineeCount) f.traineeCount = last.traineeCount;
        if (f.branchId == null && last.branchId) f.branchId = last.branchId;
        this.info.set(`تنظیمات ثابت از «${last.subject}» (آخرین گزارش) گرفته شد؛ متن را خودتان بنویسید.`);
      },
      error: () => this.error.set('دریافت آخرین گزارش ممکن نشد.')
    });
  }

  /** کتاب: گزارش کامل = عنوان + خلاصهٔ کوتاه + بدنه + توصیه‌ها. سنجش زندهٔ همین چهار اصل. */
  reportChecks(): ReportCheck[] {
    return reviewReport(this.form);
  }
  scoreText(): string {
    const s = reviewScore(this.reportChecks());
    return `${toFaDigits(String(s.done))} از ${toFaDigits(String(s.total))}`;
  }

  /**
   * گنجینۀ گزارش‌ها: اگر مدیر «برداشت ساختار» را زده باشد، چهار خانۀ ساختاری از الگو می‌آید.
   * متن هرگز کپی نمی‌شود — در بدنهٔ گزارش نام متربی هست.
   */
  private applyModelSeed(): void {
    const seed = takeStructureSeed();
    if (!seed) return;
    const res = applyStructureSeed(this.form, seed);
    this.form = res.form;
    if (res.applied.length) {
      this.info.set(`ساختار از گزارشِ الگو برداشته شد: ${res.applied.join('، ')} — متن را خودتان بنویسید.`);
    }
  }

  copyFromLastSession(): void {
    this.auth.getSessions().subscribe({
      next: (list) => {
        const uid = this.auth.user()?.id;
        const mine = (list ?? [])
          .filter((s) => !this.auth.isStaff() || !uid || s.instructorId === uid)
          .sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt));
        const last = mine[0];
        if (!last) {
          this.info.set('جلسه‌ای ثبت نشده که بتوان از رویش نوشت. اول یک جلسه ثبت کن.');
          return;
        }
        const f = this.form;
        if (!f.subject.trim()) f.subject = last.title;
        if (!f.attendeesCount) {
          const n = (last.attendees || '').split(/[,،、\n؛;]+/).filter((x) => x.trim()).length;
          if (n) f.attendeesCount = n;
        }
        if (!f.content.trim()) {
          const parts = [`پیرو جلسۀ «${last.title}»:`];
          if (last.agenda) parts.push(`دستور جلسه: ${last.agenda}`);
          if (last.decisions) parts.push(`تصمیم‌ها: ${last.decisions}`);
          parts.push('چه شد و چه واکنشی دیدم:');
          f.content = parts.join('\n');
        }
        if (!f.recommendations.trim() && last.followup) {
          f.recommendations = `پیگیری مصوبۀ جلسه: ${last.followup}`;
        }
        this.info.set(`استخوان‌بندی از آخرین جلسۀ «${last.title}» گرفته شد؛ روایت خودت را رویش بنویس.`);
      },
      error: () => this.error.set('دریافت جلسات ممکن نشد.')
    });
  }

  private persistDefaults(): void {
    try {
      const f = this.form;
      localStorage.setItem(
        'morabbi.report.defaults',
        JSON.stringify({
          branchId: f.branchId,
          reportPattern: f.reportPattern,
          reportStyle: f.reportStyle,
          planType: f.planType,
          approach: f.approach,
          audience: f.audience,
          attendeesCount: f.attendeesCount,
          traineeCount: f.traineeCount
        })
      );
    } catch {
      // ignore
    }
  }

  /** پیش‌فرض‌های دفعۀ قبل (فقط فرم تازه و بدون پیش‌نویس). */
  private applyDefaults(): void {
    try {
      const raw = localStorage.getItem('morabbi.report.defaults');
      if (!raw) return;
      const d = JSON.parse(raw) as Partial<ReportForm>;
      this.form = { ...this.form, ...d };
    } catch {
      // ignore
    }
  }

  /** هر ۱۰ ثانیه، اگر چیزی عوض شده بود، پیش‌نویس محلی را تازه می‌کند. */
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

  toggleSimple(): void {
    const v = !this.simple();
    this.simple.set(v);
    localStorage.setItem('morabbi.report.simple', v ? '1' : '0');
  }

  /** فایل ورد/متن → متن → پیش‌پرکردن کادرهای خالی. */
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
      REPORT_RULES,
      (k) => fields[k] ?? '',
      (k, v) => {
        fields[k] = v;
      }
    );
    // متنِ بدون تیتر: در اولین کادر خالیِ مفید بریز (بازخورد #۴۵ — «پیش‌پر کردن عمل نمی‌کند»)
    const leftover = res.leftover.trim();
    if (leftover.length >= 10) {
      const fallback: Array<[keyof ReportForm, string]> = [
        ['content', 'شرح فعالیت‌ها (متن بدون تیتر)'],
        ['summary', 'خلاصه (متن بدون تیتر)'],
        ['recommendations', 'پیشنهادها (متن بدون تیتر)'],
        ['challenges', 'چالش‌ها (متن بدون تیتر)'],
        ['solutions', 'راهکارها (متن بدون تیتر)'],
        ['pedagogicalNotes', 'نکات تربیتی (متن بدون تیتر)']
      ];
      const hit = fallback.find(([k]) => !(fields[k as string] ?? '').trim());
      if (hit) {
        fields[hit[0]] = leftover;
        res.filled.push(hit[1]);
      }
    }
    if (res.filled.length === 0) {
      this.info.set(`${source}: کادر خالیِ مناسبی برای متن پیدا نشد — همهٔ کادرهای اصلی از قبل پر بودند.`);
      return;
    }
    const extra = res.skipped.length ? ` — ${res.skipped.length} کادر پر بود و دست‌نخورده ماند.` : '';
    this.info.set(`${source}: ${res.filled.length} کادر پر شد (${res.filled.join('، ')})${extra} پیش از ثبت بررسی کنید.`);
    this.importText = '';
  }

  private readonly draftKey = 'morabbi_report_draft_v1';

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    const id = idParam ? Number(idParam) : null;

    // نمونه‌های صوتیِ صفِ این کاربر (مدل C): اگر worker یکی را پردازش کرده، متنش اضافه می‌شود
    this.pollPendingAudio();

    // وضعیت «بعد از ارزیابی درخشان» — نقل تشویقی همان لحظه
    if (!this.auth.isStaff()) {
      this.auth.getMyEvaluationTrend('report', 1).subscribe({
        next: (r) => {
          const p = (r.points ?? [])[0];
          if (p && p.percent !== null && p.percent >= 85) {
            this.quote.set(pickSituationalQuote('report', 'praised'));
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

    if (id) {
      this.editId.set(id);
      this.auth.getReport(id).subscribe({
        next: (r) => this.fillFromReport(r),
        error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت گزارش')
      });
    } else {
      this.applyDefaults();
      this.loadDraftLocal();
      this.applyModelSeed();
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

  cancel(): void {
    if (this.editId()) this.router.navigate(['/reports', this.editId()]);
    else this.router.navigate(['/reports']);
  }

  submit(): void {
    this.submitAs(this.form.status === 'SUBMITTED' ? 'SUBMITTED' : 'DRAFT');
  }

  submitAs(status: 'DRAFT' | 'SUBMITTED'): void {
    this.form.status = status;
    const f = this.form;
    if (!f.subject.trim()) {
      this.error.set('موضوع گزارش الزامی است.');
      return;
    }

    const payload: CreateReportPayload = {
      subject: f.subject.trim(),
      date: f.date || null,
      summary: f.summary || null,
      reportPattern: f.reportPattern || null,
      reportStyle: f.reportStyle || null,
      content: f.content || null,
      recommendations: f.recommendations || null,
      audience: f.audience || null,
      attendeesCount: f.attendeesCount || 0,
      quranRefs: this.toRefs(f.quranRefs),
      hadithRefs: this.toRefs(f.hadithRefs),
      challenges: f.challenges || null,
      solutions: f.solutions || null,
      pedagogicalNotes: f.pedagogicalNotes || null,
      transcriptionSource: f.transcriptionSource || 'MANUAL',
      transcriptionConfidence: f.transcriptionConfidence ?? null,
      planType: f.planType || 'daily',
      approach: f.approach || null,
      traineeCount: f.traineeCount || 0,
      stagePresentation: f.stagePresentation || null,
      stageThinking: f.stageThinking || null,
      stageDiscussion: f.stageDiscussion || null,
      stageReporting: f.stageReporting || null,
      groupEndurance: f.groupEndurance || null,
      groupSemiSpeed: f.groupSemiSpeed || null,
      groupSpeed: f.groupSpeed || null,
      evaluationSelf: f.evaluationSelf || null,
      status
    };
    if (this.showBranch() || this.auth.isAdminManager()) {
      payload.branchId = f.branchId;
    }

    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    const obs = this.editId()
      ? this.auth.updateReport(this.editId()!, this.stripBranchDate(payload))
      : this.auth.createReport(payload);

    obs.subscribe({
      next: (res) => {
        this.clearDraftLocal();
        this.persistDefaults();
        this.stopSpeech();
        if (status === 'SUBMITTED') {
          // آیین پایان: به‌جای ریدایرکت سرد، یک لحظۀ «تمام شد» + سه خط بازاندیشی
          this.busy.set(false);
          this.doneId.set(res.report.id);
          this.done.set(true);
          localStorage.setItem('morabbi.report.lastSubmit', new Date().toISOString());
          // پیام اثر: نوشتن به «میوۀ» خودش وصل شود
          const n = res.report.traineeCount || res.report.attendeesCount || 0;
          const branchName =
            this.branches().find((b) => b.id === res.report.branchId)?.name ||
            this.auth.user()?.branchName ||
            null;
          if (n > 0) {
            this.doneImpact.set(
              `این یادداشت، کارِ شما با ${n} متربی${branchName ? ` در حلقۀ «${branchName}»` : ''} را مستند کرد ✓`
            );
          } else if (branchName) {
            this.doneImpact.set(`گزارش حلقۀ «${branchName}» ثبت شد ✓`);
          }
          // سکان دورۀ بعد: «هفتۀ قبل نوشتی…»
          const pj = latestJournalFor('report');
          if (pj) {
            this.prevJournal.set(pj);
            if (!this.reflectNext.trim() && pj.next) this.reflectNext = pj.next;
          }
          const ym = (res.report.date || localTodayIso()).slice(0, 7);
          if (this.auth.isStaff()) {
            this.doneCount.set(null);
          } else {
            this.auth.getReports().subscribe({
              next: (list) =>
                this.doneCount.set(list.filter((r) => (r.date || '').slice(0, 7) === ym).length),
              error: () => this.doneCount.set(null)
            });
          }
          return;
        }
        this.feedbackUi.nudgeWith('گزارش ذخیره شد؛ چیزی کم یا مبهم بود؟', {
          message: 'بازخورد دربارهٔ فرم گزارش: ',
          category: 'ux'
        });
        this.router.navigate(['/reports', res.report.id]);
      },
      error: (err) => {
        this.busy.set(false);
        // قطعی اینترنت = گم‌شدن زحمت نبود؛ در صف آفلاین می‌ماند و خودش ارسال می‌شود
        if (!this.editId() && status === 'SUBMITTED' && (!navigator.onLine || err?.status === 0)) {
          this.offline.enqueue('report', payload as unknown as Record<string, unknown>, f.subject || 'گزارش بی‌عنوان');
          this.info.set('اتصال نداری — یادداشتت در صف ماند؛ به‌محض آمدن اینترنت خودش ارسال می‌شود.');
          setTimeout(() => this.router.navigate(['/reports']), 1200);
          return;
        }
        this.error.set(err?.error?.message ?? 'خطا در ذخیره گزارش');
      }
    });
  }

  applyTemplate(kind: 'daily' | 'session' | 'weekly'): void {
    const base = emptyForm();
    const common = {
      ...this.form,
      // بازۀ زمانی (روزانه/جلسه/هفتگی) در planType ثبت می‌شود؛ «الگو» چیدمان محتواست (کتاب: تقدّم زمانی)
      reportPattern: DEFAULT_REPORT_PATTERN,
      reportStyle: kind === 'weekly' ? 'analytical' : DEFAULT_REPORT_STYLE
    };

    if (kind === 'daily') {
      this.form = {
        ...common,
        subject: this.form.subject || 'گزارش روزانه فعالیت تربیتی',
        summary: this.form.summary || 'خلاصه فعالیت‌های امروز و وضعیت عمومی گروه.',
        content: this.form.content || 'شرح فعالیت‌های انجام‌شده امروز:',
        recommendations: this.form.recommendations || 'اقدامات پیشنهادی برای فردا:',
        planType: 'daily'
      };
      this.info.set('قالب گزارش روزانه اعمال شد.');
      return;
    }

    if (kind === 'session') {
      this.form = {
        ...common,
        subject: this.form.subject || 'گزارش جلسه تربیتی',
        summary: this.form.summary || 'خلاصه جلسه، موضوع و جمع‌بندی.',
        content: this.form.content || 'شرح روند برگزاری جلسه:',
        stagePresentation: this.form.stagePresentation || 'موضوع جلسه و آغاز گفتگو:',
        stageDiscussion: this.form.stageDiscussion || 'محورهای بحث و پرسش‌وپاسخ:',
        stageReporting: this.form.stageReporting || 'جمع‌بندی و خروجی جلسه:',
        planType: 'session'
      };
      this.info.set('قالب جلسه اعمال شد.');
      return;
    }

    this.form = {
      ...base,
      ...common,
      subject: this.form.subject || 'گزارش هفتگی عملکرد',
      summary: this.form.summary || 'جمع‌بندی عملکرد این هفته.',
      content: this.form.content || 'دستاوردها، چالش‌ها و نکات مهم هفته:',
      challenges: this.form.challenges || 'چالش‌های اصلی هفته:',
      solutions: this.form.solutions || 'راهکارها و اقدامات انجام‌شده:',
      planType: 'weekly'
    };
    this.info.set('قالب هفتگی اعمال شد.');
  }

  saveDraftLocal(): void {
    try {
      const json = JSON.stringify(this.form);
      localStorage.setItem(this.draftKey, json);
      this.lastDraftJson = json;
      this.info.set('پیش‌نویس محلی ذخیره شد. بعداً می‌توانید ادامه دهید.');
      this.error.set(null);
    } catch {
      this.error.set('ذخیره پیش‌نویس محلی ممکن نشد.');
    }
  }

  private loadDraftLocal(): void {
    try {
      const raw = localStorage.getItem(this.draftKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<ReportForm>;
      this.form = { ...emptyForm(), ...parsed };
      // پیش‌نویس‌های قدیمی این دو کلید را نداشتند (یا خالی داشتند)؛ پیش‌فرضِ کتاب جای خالی را پر می‌کند
      if (!this.form.reportPattern) this.form.reportPattern = DEFAULT_REPORT_PATTERN;
      if (!this.form.reportStyle) this.form.reportStyle = DEFAULT_REPORT_STYLE;
      this.lastDraftJson = raw;
      this.info.set('پیش‌نویس محلی بازیابی شد — ادامه همان کاری که نیمه‌کاره ماند.');
    } catch {
      // Ignore invalid local draft.
    }
  }

  private clearDraftLocal(): void {
    try {
      localStorage.removeItem(this.draftKey);
    } catch {
      // ignore
    }
  }

  private fillFromReport(r: DailyReport): void {
    this.form = {
      branchId: r.branchId,
      date: (r.date || '').slice(0, 10),
      subject: r.subject,
      summary: r.summary ?? '',
      reportPattern: r.reportPattern ?? '',
      reportStyle: r.reportStyle ?? '',
      content: r.content ?? '',
      recommendations: r.recommendations ?? '',
      audience: r.audience ?? '',
      attendeesCount: r.attendeesCount,
      quranRefs: this.toCsv(r.quranRefs),
      hadithRefs: this.toCsv(r.hadithRefs),
      challenges: r.challenges ?? '',
      solutions: r.solutions ?? '',
      pedagogicalNotes: r.pedagogicalNotes ?? '',
      transcriptionSource: r.transcriptionSource || 'MANUAL',
      transcriptionConfidence: r.transcriptionConfidence,
      planType: r.planType || 'daily',
      approach: r.approach ?? '',
      traineeCount: r.traineeCount,
      stagePresentation: r.stagePresentation ?? '',
      stageThinking: r.stageThinking ?? '',
      stageDiscussion: r.stageDiscussion ?? '',
      stageReporting: r.stageReporting ?? '',
      groupEndurance: r.groupEndurance ?? '',
      groupSemiSpeed: r.groupSemiSpeed ?? '',
      groupSpeed: r.groupSpeed ?? '',
      evaluationSelf: r.evaluationSelf ?? '',
      status: r.status ?? 'DRAFT'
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

  private stripBranchDate(p: CreateReportPayload) {
    const { branchId, date, ...rest } = p;
    return rest;
  }
}
