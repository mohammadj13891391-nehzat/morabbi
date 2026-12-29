import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { BookSummary } from '../../core/models/morabbi.models';

@Component({
  selector: 'app-books',
  imports: [CommonModule, FormsModule, RouterLink, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">کتابخانه <app-help-tip text="مجموعۀ کتاب‌های آموزشی که در طرح درس‌ها به کار می‌روند؛ زیر عنوان هر کارت، برچسب دسته و حلقه‌های مرتبط (مبانی/تأسیس/تعالی) آمده — اگر برچسب «بدون حلقه» دیدید یعنی کتاب به حلقۀ خاصی محدود نشده. مدیران در هر کارت با «ویرایش» وارد فرم اصلاح کتاب می‌شوند و با «حذف» آن را پس از تأیید برای همیشه پاک می‌کنند." /></h1>
      <div class="toolbar">
        <input
          type="search"
          placeholder="جستجو در عنوان، نویسنده یا محتوا..."
          [(ngModel)]="search"
          (ngModelChange)="onSearch()"
        />
        <app-help-tip text="می‌توانید بخشی از عنوان، نام نویسنده یا حتی واژه‌ای از محتوای کتاب را بنویسید؛ چند لحظه پس از تایپ، فهرست خودکار به‌روز می‌شود." />
        <select [(ngModel)]="loopFilter" (ngModelChange)="load()">
          <option value="">همهٔ حلقه‌ها</option>
          <option value="مبانی">مبانی</option>
          <option value="تأسیس">تأسیس</option>
          <option value="تعالی">تعالی</option>
        </select>
        <app-help-tip text="این کشویی فهرست را فقط به کتاب‌های یک حلقه محدود می‌کند؛ «همهٔ حلقه‌ها» یعنی بدون فیلتر. با تغییرش نتیجه فوراً تازه می‌شود." />
        <button routerLink="/books/new" class="btn" *ngIf="auth.isAdminManager()">افزودن کتاب</button>
        <app-help-tip *ngIf="auth.isAdminManager()" text="صفحۀ «افزودن کتاب» را باز می‌کند؛ با پر کردن عنوان و محتوا و زدن دکمۀ افزودن، کتاب تازه در همین فهرست ظاهر می‌شود." />
      </div>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <div class="card" *ngFor="let b of displayed()">
      <div class="b-head">
        <h3 class="card-title" style="margin: 0">{{ b.title }}</h3>
        <div class="badges">
          <span class="badge" *ngIf="b.category">{{ b.category }}</span>
          <span class="badge" *ngFor="let l of b.loops">{{ l }}</span>
          <span class="badge" *ngIf="b.loops.length === 0">بدون حلقه</span>
        </div>
        <div class="actions">
          <a [routerLink]="'/books/' + b.id" class="btn btn-secondary btn-sm" *ngIf="auth.isAdminManager()">ویرایش</a>
          <button class="btn btn-danger btn-sm" (click)="remove(b)" *ngIf="auth.isAdminManager()">حذف</button>
        </div>
      </div>
      <p class="author" *ngIf="b.author">{{ b.author }}</p>
      <p class="desc" *ngIf="b.description">{{ b.description }}</p>
    </div>
    <div class="empty" *ngIf="!loading() && displayed().length === 0">کتابی یافت نشد.</div>
  `,
  styles: `
    .b-head {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 6px;
    }
    .badges {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .actions {
      margin-right: auto;
      display: flex;
      gap: 6px;
    }
    .author {
      color: var(--lp-muted, #666);
      font-size: 13px;
      margin: 4px 0;
    }
    .desc {
      color: var(--lp-text, #222);
      font-size: 14px;
      line-height: 1.9;
      margin: 6px 0 0;
      white-space: pre-wrap;
    }
  `
})
export class BooksListComponent implements OnInit {
  readonly auth = inject(AuthService);
  private timer: ReturnType<typeof setTimeout> | null = null;

  readonly list = signal<BookSummary[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  search = '';
  loopFilter = '';

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.auth.getBooks(this.search.trim() || undefined, this.loopFilter || undefined).subscribe({
      next: (list) => {
        this.list.set(list);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'خطا در دریافت کتاب‌ها');
        this.loading.set(false);
      }
    });
  }

  onSearch(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.load(), 300);
  }

  displayed(): BookSummary[] {
    return this.list();
  }

  remove(b: BookSummary): void {
    if (!window.confirm(`کتاب «${b.title}» حذف شود؟`)) return;
    this.auth.deleteBook(b.id).subscribe({
      next: () => {
        this.info.set('کتاب حذف شد.');
        this.load();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در حذف کتاب')
    });
  }
}
