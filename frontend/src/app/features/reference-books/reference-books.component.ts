import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RefBook, RefBookChunksResult, RefBookSearchResult } from '../../core/models/morabbi.models';
import { AuthService } from '../../core/services/api.service';
import { HelpTipComponent } from '../../shared/help-tip.component';

/**
 * کتابخانهٔ مرجع — فهرست/جستجوی کتاب‌ها + مرور متن (chunks) و جستجوی درون‌کتاب (Meilisearch).
 * فقط-خواندنی؛ ثبت و ایندکس‌سازی در AdminReferenceController است.
 */
@Component({
  selector: 'app-reference-books',
  imports: [CommonModule, FormsModule, HelpTipComponent],
  styles: [
    `
      .layout { display: grid; grid-template-columns: 320px 1fr; gap: 16px; align-items: start; }
      @media (max-width: 768px) { .layout { grid-template-columns: 1fr; } }
      .book-row {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 10px; border-radius: 8px; cursor: pointer;
      }
      .book-row:hover { background: #f1f5f9; }
      .book-row.active { background: #eef2ff; }
      .chunk {
        padding: 12px; border: 1px solid var(--lp-border, #e2e8f0); border-radius: 8px;
        margin-bottom: 8px; line-height: 1.9; white-space: pre-wrap;
      }
      .chunk .meta { font-size: 11px; color: var(--lp-muted, #64748b); margin-bottom: 6px; }
      mark { background: #fde68a; padding: 0 2px; border-radius: 2px; }
    `,
  ],
  template: `
    <div class="page-header">
      <h2>📚 کتابخانهٔ مرجع <app-help-tip text="کتاب‌های مرجع (قرآن، روایات و…) با متن کامل. روی نام هر کتاب در فهرست کلیک کنید تا متن و جستجوی درون‌کتابش باز شود. این بخش فقط‌خواندنی است؛ ثبت و افزودن کتاب در پنل مدیریت انجام می‌شود." /></h2>
      <div class="sub">مرور متن کامل کتاب‌ها + جستجوی درون‌کتاب</div>
    </div>

    <div class="layout">
      <div class="card">
        <input type="search" [(ngModel)]="search" (ngModelChange)="onSearch()" placeholder="جستجوی کتاب (عنوان/نویسنده/منبع)..." />
        <app-help-tip text="می‌توانید بخشی از عنوان، نویسنده یا منبع کتاب را بنویسید تا فهرست ستون فیلتر شود؛ عدد «بخش» کنار هر کتاب یعنی متنش به چند تکه تقسیم شده است." />
        <div class="hint" *ngIf="books().length === 0 && !search">کتابی ثبت نشده است.</div>
        <div
          *ngFor="let b of books()"
          class="book-row"
          [class.active]="selected()?.id === b.id"
          (click)="select(b)"
        >
          <div>
            <div style="font-weight: 600">{{ b.title }}</div>
            <div class="hint" style="margin: 0">
              <ng-container *ngIf="b.author">{{ b.author }} • </ng-container>{{ b.chunkCount.toLocaleString('fa-IR') }} بخش
            </div>
          </div>
          <span *ngIf="b.category" class="badge">{{ b.category }}</span>
        </div>
      </div>

      <div>
        <div *ngIf="!selected()" class="card">
          <div class="empty">یک کتاب را انتخاب کنید تا متن و جستجوی درون‌کتاب نمایش داده شود.</div>
        </div>

        <ng-container *ngIf="selected()">
          <div class="card">
            <h3 class="card-title" style="margin: 0">
              {{ selected()!.title }}
              <span class="hint" style="display: inline">{{ selected()!.source ? '• ' + selected()!.source : '' }}{{ selected()!.volume ? '• جلد ' + selected()!.volume : '' }}</span>
              <app-help-tip text="این کارت متن کتاب انتخابی را نشان می‌دهد؛ «منبع» و «جلد» یعنی کتاب از کدام چاپ و چه بخشی از آن ایندکس شده است." />
            </h3>
            <div style="display: flex; gap: 8px; margin-top: 10px">
              <input type="search" [(ngModel)]="inBook" (ngModelChange)="inBookSearch()" placeholder="جستجو در این کتاب..." style="flex: 1" />
              <app-help-tip text="واژه یا عبارت مورد نظرتان را در متن همین کتاب بنویسید؛ نتایج با هایلایت زرد نمایش داده می‌شود." />
              <button class="btn btn-sm" (click)="inBookSearch()" [disabled]="searchingBook()">جستجو</button>
              <app-help-tip text="عبارت بالا را در تمام متن کتاب جستجو می‌کند و تکه‌های دارای آن را با مشخص کردن کلمهٔ پیدا‌شده نمایش می‌دهد." />
              <button class="btn btn-secondary btn-sm" (click)="loadChunks()">متن</button>
              <app-help-tip text="حالت جستجو را می‌بندد و نمونه‌ای از متن کتاب را به ترتیب اصلی از ابتدا نشان می‌دهد تا پیوسته بخوانید." />
            </div>
            <div class="alert alert-error" *ngIf="bookError()" style="margin-top: 8px">{{ bookError() }}</div>

            <div *ngIf="searchingBook()" class="hint" style="margin-top: 8px">در حال جستجو...</div>

            <ng-container *ngIf="searchResults()">
              <div class="hint" style="margin-top: 8px">
                {{ searchResults()!.total.toLocaleString('fa-IR') }} نتیجه برای «{{ inBook }}»
              </div>
              <div *ngFor="let c of searchResults()!.chunks" class="chunk">
                <div class="meta"><ng-container *ngIf="c.meta">{{ c.meta }}</ng-container></div>
                <div [innerHTML]="hl(c)"></div>
              </div>
              <div style="display: flex; gap: 8px; margin-top: 8px" *ngIf="searchResults()!.total > searchResults()!.take">
                <button class="btn btn-secondary btn-sm" [disabled]="searchPage() <= 0" (click)="inBookSearch(searchPage() - 1)">قبلی</button>
                <button class="btn btn-secondary btn-sm" [disabled]="(searchPage() + 1) * searchResults()!.take >= searchResults()!.total" (click)="inBookSearch(searchPage() + 1)">بعدی</button>
                <app-help-tip text="بین صفحه‌های نتیجۀ جستجو جابه‌جا می‌شوید؛ «بعدی» ده تکتۀ بعدی را می‌آورد و وقتی به آخرین صفحه برسید غیرفعال می‌شود." />
              </div>
            </ng-container>

            <ng-container *ngIf="chunkList()">
              <div class="hint" style="margin-top: 8px">نمونه از متن کتاب ({{ chunkList()!.total.toLocaleString('fa-IR') }} بخش)</div>
              <app-help-tip text="تکه‌های متن به ترتیب کتاب آمده‌اند؛ تکه‌های بلند ابتدا خلاصه نشان داده می‌شوند و دکمۀ «نمایش کامل متن» زیر همان تکه، ادامۀ متنش را باز و با «بستن» دوباره جمعش می‌کند." />
              <div *ngFor="let c of chunkList()!.chunks; let i = index" class="chunk">
                <div class="meta" *ngIf="c.meta">{{ c.meta }}</div>
                <div>{{ openChunks().includes(i) || c.text.length <= 500 ? c.text : c.text.slice(0, 500) + '…' }}</div>
                <button
                  *ngIf="c.text.length > 500"
                  class="btn btn-secondary btn-sm"
                  style="margin-top: 8px"
                  (click)="toggleChunk(i)"
                >{{ openChunks().includes(i) ? 'بستن' : 'نمایش کامل متن' }}</button>
              </div>
            </ng-container>
          </div>
        </ng-container>
      </div>
    </div>
  `,
})
export class ReferenceBooksComponent {
  readonly auth = inject(AuthService);

  readonly books = signal<RefBook[]>([]);
  readonly selected = signal<RefBook | null>(null);
  readonly searchingBook = signal(false);
  readonly bookError = signal<string | null>(null);
  readonly searchResults = signal<RefBookSearchResult | null>(null);
  readonly chunkList = signal<RefBookChunksResult | null>(null);
  /** بخش‌هایی که مربی «نمایش کامل» زده (بازخورد #22: متن نمونه کامل دیده نمی‌شد). */
  readonly openChunks = signal<number[]>([]);
  readonly searchPage = signal(0);

  search = '';
  inBook = '';

  constructor() {
    this.loadList();
  }

  private loadList(): void {
    this.auth.getRefBooks().subscribe({
      next: (list) => this.books.set(list ?? []),
      error: () => this.books.set([])
    });
  }

  onSearch(): void {
    this.searchResults.set(null);
    this.chunkList.set(null);
    this.auth.getRefBooks(this.search.trim() || undefined).subscribe({
      next: (list) => this.books.set(list ?? []),
      error: () => this.books.set([])
    });
  }

  select(b: RefBook): void {
    this.selected.set(b);
    this.inBook = '';
    this.searchResults.set(null);
    this.chunkList.set(null);
    this.bookError.set(null);
    this.loadChunks();
  }

  loadChunks(): void {
    const b = this.selected();
    if (!b) return;
    this.searchResults.set(null);
    this.openChunks.set([]);
    this.bookError.set(null);
    this.auth.refBookChunks(b.id).subscribe({
      next: (r) => this.chunkList.set(r),
      error: (e) => this.bookError.set(e?.error?.error ?? e?.message ?? 'متن کتاب در دسترس نیست (Meilisearch خاموش است).')
    });
  }

  toggleChunk(i: number): void {
    this.openChunks.update((open) => (open.includes(i) ? open.filter((x) => x !== i) : [...open, i]));
  }

  inBookSearch(page = 0): void {
    const b = this.selected();
    if (!b || !this.inBook.trim()) return;
    this.searchingBook.set(true);
    this.bookError.set(null);
    this.chunkList.set(null);
    this.searchPage.set(page);
    this.auth.searchRefBook(b.id, this.inBook.trim(), 10, page).subscribe({
      next: (r) => {
        this.searchingBook.set(false);
        this.searchResults.set(r);
      },
      error: (e) => {
        this.searchingBook.set(false);
        this.bookError.set(e?.error?.error ?? 'جستجو در دسترس نیست.');
      }
    });
  }

  /** هایلایت کلمهٔ جستجو: textHl Meilisearch (<em>...</em>) را امن و به <mark> تبدیل می‌کند. */
  hl(c: { text: string; textHl?: string | null }): string {
    const A = '\u0001';
    const B = '\u0002';
    const s = (c.textHl && c.textHl.trim().length > 0 ? c.textHl : c.text)
      // توکن‌های ۱-۲ حرفی Meili (ال / أن / ا) هایلایت را شلوغ می‌کنند → حذف
      .replace(/<em>([^<]{0,2})<\/em>/g, '$1');
    // اول tag را با placeholder جایگزین، بعد escape، بعد placeholder را به mark تبدیل
    return s
      .replace(/<em>/g, A)
      .replace(/<\/em>/g, B)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(new RegExp(A, 'g'), '<mark>')
      .replace(new RegExp(B, 'g'), '</mark>');
  }
}
