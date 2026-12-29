import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { CreateBookPayload, UpdateBookPayload } from '../../core/models/morabbi.models';

@Component({
  selector: 'app-book-form',
  imports: [CommonModule, FormsModule, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">{{ isEdit() ? 'ویرایش کتاب' : 'افزودن کتاب' }}</h1>
      <button class="btn btn-secondary" (click)="back()">بازگشت</button>
      <app-help-tip text="بدون ذخیره به صفحۀ کتابخانه بازمی‌گردید؛ نوشته‌های ذخیره‌نشده از بین می‌روند." />
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <div class="card">
      <div class="field">
        <label>عنوان کتاب * <app-help-tip text="نام کامل کتاب را بنویسید؛ همین عنوان در فهرست کتابخانه و در کارت‌ها نمایش داده می‌شود. این کادر الزامی است." /></label>
        <input [(ngModel)]="form.title" placeholder="مثلاً: رسال۔ الائمة" />
      </div>
      <div class="field">
        <label>نویسنده <app-help-tip text="نام مؤلف یا گردآورندۀ کتاب را بنویسید؛ زیر عنوان کتاب در فهرست نمایش داده می‌شود و با نام نویسنده هم می‌توان جستجو کرد." /></label>
        <input [(ngModel)]="form.author" placeholder="نام نویسنده" />
      </div>
      <div class="field">
        <label>دسته‌بندی <app-help-tip text="موضوع کلی کتاب را در یک کلمه بنویسید (مثلاً «اخلاق» یا «فقه»)؛ به شکل برچسب رنگی کنار عنوان کتاب نشان داده می‌شود و در دسته‌بندی‌ها به کار می‌آید." /></label>
        <input [(ngModel)]="form.category" placeholder="مثلاً: اخلاق، فقه، اعتقادات" />
      </div>
      <div class="field">
        <label>توضیح <app-help-tip text="چند خط درباره اینکه کتاب درباره چیست و به درد چه حلقه‌ای می‌خورد بنویسید؛ در فهرست کتابخانه زیر نام کتاب خوانده می‌شود." /></label>
        <textarea [(ngModel)]="form.description"></textarea>
      </div>
      <div class="field">
        <label>حلقه‌های مرتبط (تخلیه = برای همه) <app-help-tip text="با تیک زدن مشخص کنید این کتاب مربوط به کدام حلقه‌های تربیتی است (می‌توانید چندتا انتخاب کنید)؛ برچسب حلقه‌ها کنار عنوان کتاب ظاهر می‌شود. اگر هیچ‌کدام را تیک نزنید، کتاب «بدون حلقه» و برای همه فعال‌ها قابل استفاده است." /></label>
        <div class="loops">
          <label *ngFor="let l of allLoops">
            <input type="checkbox" [checked]="selectedLoops.includes(l)" (change)="toggleLoop(l)" />
            {{ l }}
          </label>
        </div>
      </div>
      <div class="field">
        <label>محتوای کتاب <app-help-tip text="متن اصلی یا خلاصۀ محتوای کتاب را اینجا بچسبانید؛ مربی‌ها می‌توانند در «کتابخانۀ آموزشی» داخل فرم طرح درس همین متن را ببینند و به منابع اضافه کنند." /></label>
        <textarea [(ngModel)]="form.content" style="min-height: 220px"></textarea>
      </div>

      <div class="field" *ngIf="isEdit()">
        <label> <input type="checkbox" [(ngModel)]="form.isActive" /> فعال <app-help-tip text="اگر تیک باشد کتاب در فهرست و انتخاب مربی‌ها فعال است؛ برداشتن تیک آن را از دسترس مربی‌ها خارج می‌کند بدون اینکه حذف شود — برای کتاب‌هایی که موقتاً نباید در دسترس باشند مناسب است." /></label>
      </div>

      <button class="btn" [disabled]="busy()" (click)="save()">{{ isEdit() ? 'ذخیره' : 'افزودن' }}</button>
      <app-help-tip text="کتاب را ثبت (یا تغییراتتان را ذخیره) می‌کند و به فهرست کتابخانه بازمی‌گردید؛ عنوان کتاب باید پر باشد، وگرنه پیام خطا می‌گیرید." />
    </div>
  `,
  styles: `
    .loops {
      display: flex;
      gap: 18px;
      flex-wrap: wrap;
      padding: 6px 0;
    }
    .loops label {
      display: flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      font-weight: normal;
    }
  `
})
export class BookFormComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly allLoops = ['مبانی', 'تأسیس', 'تعالی'];
  readonly isEdit = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);

  editId: number | null = null;
  selectedLoops: string[] = [];
  form: CreateBookPayload & { isActive?: boolean } = {
    title: '',
    author: null,
    category: null,
    description: null,
    content: '',
    loops: []
  };

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.editId = +id;
      this.isEdit.set(true);
      this.auth.getBook(this.editId).subscribe({
        next: (b) => {
          this.form = {
            title: b.title,
            author: b.author,
            category: b.category,
            description: b.description,
            content: b.content,
            loops: b.loops,
            isActive: b.isActive
          };
          this.selectedLoops = [...b.loops];
        },
        error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت کتاب')
      });
    }
  }

  toggleLoop(l: string): void {
    const i = this.selectedLoops.indexOf(l);
    if (i >= 0) this.selectedLoops.splice(i, 1);
    else this.selectedLoops.push(l);
  }

  save(): void {
    if (!this.form.title.trim()) {
      this.error.set('عنوان کتاب الزامی است.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    const base = {
      title: this.form.title.trim(),
      author: this.form.author?.trim() || null,
      category: this.form.category?.trim() || null,
      description: this.form.description?.trim() || null,
      content: this.form.content ?? '',
      loops: this.selectedLoops
    };
    const req =
      this.isEdit() && this.editId
        ? this.auth.updateBook(this.editId, { ...base, isActive: this.form.isActive ?? true } as UpdateBookPayload)
        : this.auth.createBook(base as CreateBookPayload);
    req.subscribe({
      next: () => {
        this.busy.set(false);
        this.router.navigate(['/books']);
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(err?.error?.message ?? 'خطا در ذخیره کتاب');
      }
    });
  }

  back(): void {
    this.router.navigate(['/books']);
  }
}
