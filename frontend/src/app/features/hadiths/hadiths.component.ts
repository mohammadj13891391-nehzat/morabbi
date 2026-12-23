import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { FeedbackUiService } from '../../core/services/feedback-ui.service';
import { MorabbiHadith } from '../../core/models/morabbi.models';

@Component({
  selector: 'app-hadiths',
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="page-header">
      <h1 class="page-title">احادیث و روایات</h1>
      <div class="toolbar">
        <input
          type="search"
          [readonly]="searching()"
          inputmode="search"
          autocomplete="off"
          enterKeyHint="search"
          placeholder="جستجو در کتاب، راوی یا فصل..."
          [(ngModel)]="search"
          (ngModelChange)="onSearch()"
        />
        <select [(ngModel)]="sourceFilter">
          <option value="">همهٔ کتاب‌ها</option>
          <option *ngFor="let s of sources()">{{ s }}</option>
        </select>
        <label class="deep-toggle">
          <input type="checkbox" [(ngModel)]="deep" (ngModelChange)="onSearch()" />
          جستجوی عمیق در متن
        </label>
        <button routerLink="/hadiths/new" class="btn" *ngIf="auth.isAdminManager()">افزودن حدیث</button>
      </div>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="hint" *ngIf="searching()">در حال جستجو{{ deep ? ' (عمیق — چند ثانیه طول می‌کشد)' : '' }}...</div>
    <div class="hint" *ngIf="!search.trim()">
      نمایش: {{ displayed().length }} رکورد (هر رکورد یک جلد/بخش از یک کتاب است)
    </div>
    <div class="hint" *ngIf="search.trim()">
      <ng-container *ngIf="deep && totalCount()! > displayed().length">
        {{ displayed().length }} از {{ totalCount() }} رکورد (جستجوی عمیق — نمایش ۱۰۰ اول)
      </ng-container>
      <ng-container *ngIf="!(deep && totalCount()! > displayed().length)">
        {{ displayed().length }} نتیجه
      </ng-container>
    </div>

    <div class="card" *ngFor="let h of displayed()">
      <div class="h-head">
        <span class="badge">{{ h.source }}</span>
        <span class="badge" *ngIf="h.narrator">روایت: {{ h.narrator }}</span>
        <span class="badge" *ngIf="h.topic">{{ h.topic }}</span>
        <span class="badge badge-ref" *ngIf="h.reference">حدیث {{ h.reference }}</span>
        <div class="actions">
          <a [routerLink]="'/hadiths/' + h.id" class="btn btn-secondary btn-sm" *ngIf="auth.isAdminManager()">ویرایش</a>
          <button class="btn btn-danger btn-sm" (click)="remove(h)" *ngIf="auth.isAdminManager()">حذف</button>
        </div>
      </div>
      <p class="text" *ngIf="!fullText()[h.id]">
        {{ (h.textFa && h.textFa.length > h.textAr.length ? h.textFa : h.textAr) || '—' }}
      </p>
      <div *ngIf="fullText()[h.id]">
        <p class="text" *ngIf="fullText()[h.id]!.textFa" dir="rtl">{{ fullText()[h.id]!.textFa }}</p>
        <p class="text arabic" dir="rtl">{{ fullText()[h.id]!.textAr }}</p>
      </div>
      <button class="btn btn-secondary btn-sm full-btn" (click)="toggleFull(h)">
        {{ fullText()[h.id] ? 'بستن متن کامل' : 'مشاهده متن کامل' }}
      </button>
      <div class="hint loading" *ngIf="loadingFull()[h.id]">در حال بارگذاری متن کامل...</div>
    </div>
    <div class="empty" *ngIf="!searching() && displayed().length === 0">
      حدیثی یافت نشد.
      <button class="btn btn-secondary btn-sm" type="button" (click)="reportEmptySearch()">گزارش کمبود محتوا</button>
    </div>
  `,
  styles: `
    .h-head {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
      flex-wrap: wrap;
    }
    .actions {
      margin-right: auto;
      display: flex;
      gap: 6px;
    }
    .text {
      font-size: 15px;
      line-height: 2;
      margin: 0;
      white-space: pre-wrap;
      max-height: 300px;
      overflow-y: auto;
    }
    .text.arabic {
      font-family: 'Traditional Arabic', 'Amiri', var(--lp-font);
      font-size: 17px;
    }
    .deep-toggle {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      color: var(--lp-text, #222);
      cursor: pointer;
      white-space: nowrap;
    }
    .hint {
      color: var(--lp-muted, #666);
      font-size: 13px;
      margin: 8px 0;
    }
    details {
      margin-top: 8px;
    }
    summary {
      cursor: pointer;
      font-size: 13px;
      color: var(--lp-muted, #666);
    }
    .full-btn {
      margin-top: 10px;
    }
    .hint.loading {
      margin-top: 6px;
    }
    .badge-ref {
      direction: ltr;
    }
  `
})
export class HadithsComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly feedbackUi = inject(FeedbackUiService);
  private readonly router = inject(Router);
  private timer: ReturnType<typeof setTimeout> | null = null;

  readonly results = signal<MorabbiHadith[]>([]);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly searching = signal(false);
  readonly totalCount = signal<number | null>(null);
  readonly fullText = signal<Record<number, MorabbiHadith>>({});
  readonly loadingFull = signal<Record<number, boolean>>({});
  search = '';
  deep = false;
  sourceFilter = '';
  /** درخواست جدیدی که وسط جستجوی در جریان رسید (بازخورد #19). */
  private pendingSearch: string | null = null;
  private searchSeq = 0;

  reportEmptySearch(): void {
    const q = this.search.trim();
    this.feedbackUi.openWith({
      message: q
        ? `در جستجوی احادیث برای «${q}» حدیثی پیدا نشد${this.deep ? ' (جستجوی عمیق)' : ''}.`
        : 'در فهرست احادیث، موردی که دنبالش بودم نبود.',
      category: 'content'
    });
  }

  sources(): string[] {
    return Array.from(
      new Set(
        this.results()
          .map((h) => h.source)
          .filter((s) => s.length > 0)
      )
    ).sort((a, b) => a.localeCompare(b, 'fa'));
  }

  displayed(): MorabbiHadith[] {
    if (!this.sourceFilter) return this.results();
    return this.results().filter((h) => h.source === this.sourceFilter);
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.fullText.set({});
    this.totalCount.set(null);
    this.auth.getHadiths().subscribe({
      next: (list) => this.results.set(list),
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت احادیث')
    });
  }

  onSearch(): void {
    if (this.timer) clearTimeout(this.timer);
    const q = this.search.trim();
    if (!q) {
      this.pendingSearch = null;
      this.searching.set(false);
      this.load();
      return;
    }
    // اگر جستجوی قبلی هنوز در جریان است، کلید بعدی را دور نمی‌اندازیم؛
    // بعد از پایان، آخرین عبارت جستجو می‌شود (بازخورد #19).
    if (this.searching()) {
      this.pendingSearch = q;
      return;
    }
    this.timer = setTimeout(() => this.runSearch(q), 600);
  }

  private runSearch(q: string): void {
    this.pendingSearch = null;
    this.searching.set(true);
    this.fullText.set({});
    const seq = ++this.searchSeq;
    this.auth.searchHadiths(q, this.deep).subscribe({
      next: (res) => {
        if (seq !== this.searchSeq) return; // پاسخ قدیمی نادیده گرفته می‌شود (بازخورد #19)
        this.results.set(res.results);
        this.totalCount.set(res.totalCount ?? res.count);
        this.searching.set(false);
        this.flushPending();
      },
      error: (err) => {
        if (seq !== this.searchSeq) return;
        this.error.set(err?.error?.message ?? 'خطا در جستجو');
        this.searching.set(false);
        this.flushPending();
      }
    });
  }

  private flushPending(): void {
    const p = this.pendingSearch;
    if (!p) return;
    if (this.timer) clearTimeout(this.timer);
    // فراخوانی مستقیم runSearch (نه onSearch) — وگرنه صف هرگز تخلیه نمی‌شود.
    this.timer = setTimeout(() => this.runSearch(p), 150);
  }

  toggleFull(h: MorabbiHadith): void {
    const current = this.fullText();
    if (current[h.id]) {
      const next = { ...current };
      delete next[h.id];
      this.fullText.set(next);
      return;
    }
    this.loadingFull.set({ ...this.loadingFull(), [h.id]: true });
    this.auth.getHadith(h.id).subscribe({
      next: (full) => {
        if (full) this.fullText.set({ ...this.fullText(), [full.id]: full });
        const lf = { ...this.loadingFull() };
        delete lf[h.id];
        this.loadingFull.set(lf);
      },
      error: () => {
        const lf = { ...this.loadingFull() };
        delete lf[h.id];
        this.loadingFull.set(lf);
        this.error.set('خطا در دریافت متن کامل حدیث');
      }
    });
  }

  remove(h: MorabbiHadith): void {
    if (!window.confirm('این حدیث حذف شود؟')) return;
    this.auth.deleteHadith(h.id).subscribe({
      next: () => {
        this.info.set('حدیث حذف شد.');
        this.load();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در حذف حدیث')
    });
  }
}
