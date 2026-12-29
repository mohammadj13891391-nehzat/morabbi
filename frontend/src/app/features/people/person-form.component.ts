import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { CreatePersonPayload, Person } from '../../core/models/morabbi.models';
import { normalizePhone } from '../../core/utils/phone';
import { HelpTipComponent } from '../../shared/help-tip.component';

@Component({
  selector: 'app-person-form',
  imports: [CommonModule, FormsModule, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">{{ isEdit() ? 'ویرایش فرد' : 'افزودن فرد' }}</h1>
      <button class="btn btn-secondary" (click)="back()">بازگشت</button>
      <app-help-tip text="بدون ذخیره به فهرست افراد برمی‌گردید؛ تغییراتی که نوشته‌اید ثبت نمی‌شود." />
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <div class="card">
      <div class="grid-2">
        <div class="field">
          <label>نام و نام خانوادگی * <app-help-tip text="نام کامل فرد را بنویسید؛ همان‌طور که در حلقه صدا می‌زنیدش. تنها کادر اجباری همین است و در فهرست افراد نمایش داده می‌شود."></app-help-tip></label>
          <input [(ngModel)]="form.name" />
        </div>
        <div class="field">
          <label>کد ملی <app-help-tip text="کد ملی ۱۰ رقمی را وارد کنید؛ برای ساخت پرونده و جستجو کمک می‌کند. اگر در دسترس ندارید، خالی بگذارید."></app-help-tip></label>
          <input [(ngModel)]="form.code" dir="ltr" />
        </div>
        <div class="field">
          <label>سن <app-help-tip text="سن دقیق را عددی وارد کنید؛ در گروه‌بندی سنی و گزارش‌های رشد استفاده می‌شود."></app-help-tip></label>
          <input type="number" [(ngModel)]="form.age" dir="ltr" />
        </div>
        <div class="field">
          <label>تلفن <app-help-tip text="شماره تماس (ترجیحاً با ۰۹ شروع‌شده) را وارد کنید؛ هنگام خروج از این کادر خودکار یکدست می‌شود تا در پیام‌ها قابل استفاده باشد."></app-help-tip></label>
          <input [(ngModel)]="form.phone" dir="ltr" (blur)="normalizePhoneField()" />
        </div>
        <div class="field">
          <label>پایه <app-help-tip text="پایۀ تحصیلی را بنویسید؛ مثلاً «دهم» یا «ششم». در انتخاب محتوا و برنامه‌ریزی به دردتان می‌خورد."></app-help-tip></label>
          <input [(ngModel)]="form.grade" placeholder="مثلا: دهم" />
        </div>
        <div class="field">
          <label>گروه <app-help-tip text="گروه تربیتی فرد را انتخاب کنید: استقامتی، نیمه‌سرعتی یا سرعتی. اگر هنوز مشخص نیست، «بدون گروه» را نگه دارید و بعداً ویرایش کنید."></app-help-tip></label>
          <select [(ngModel)]="form.group">
            <option value="">بدون گروه</option>
            <option value="ESTEGHLATI">استقامتی</option>
            <option value="NIMESORAT">نیمه‌سرعتی</option>
            <option value="SORATI">سرعتی</option>
          </select>
        </div>
        <div class="field">
          <label>تاریخ پیوست <app-help-tip text="تاریخی که فرد به حلقه پیوسته را از تقویم انتخاب کنید؛ در محاسبۀ سابقه و گزارش‌های رشد استفاده می‌شود. اگر نمی‌دانید، خالی بگذارید."></app-help-tip></label>
          <input type="date" [(ngModel)]="form.joinDate" dir="ltr" />
        </div>
      </div>
      <div class="field">
        <label>توضیحات <app-help-tip text="نکات مهم دربارهٔ این فرد — ویژگی اخلاقی، وضعیت خانوادگی، نیازهای خاص — اینجا بنویسید تا در ارزیابی‌ها و پیگیری‌ها فراموش نشود."></app-help-tip></label>
        <textarea [(ngModel)]="form.note"></textarea>
      </div>
      <button class="btn" [disabled]="busy()" (click)="save()">{{ isEdit() ? 'ذخیره' : 'افزودن' }}</button>
      <app-help-tip text="فرد را ذخیره می‌کند و به فهرست افراد می‌برد؛ اگر نام خالی باشد پیام «نام الزامی است» را می‌بینید." />
    </div>
  `
})
export class PersonFormComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly isEdit = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);

  editId: number | null = null;
  form: CreatePersonPayload = {
    name: '',
    code: '',
    age: null,
    phone: '',
    grade: '',
    group: '',
    joinDate: '',
    note: ''
  };

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.editId = +id;
      this.isEdit.set(true);
      this.auth.getPeople().subscribe({
        next: (list) => {
          const p = list.find((x) => x.id === this.editId);
          if (!p) {
            this.error.set('فرد یافت نشد.');
            return;
          }
          this.form = {
            name: p.name,
            code: p.code ?? '',
            age: p.age ?? null,
            phone: p.phone ?? '',
            grade: p.grade ?? '',
            group: p.group ?? '',
            joinDate: p.joinDate ?? '',
            note: p.note ?? ''
          };
        },
        error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت فرد')
      });
    }
  }

  /** یکدست‌سازی تلفن هنگام ترک فیلد (بازخورد #34: فاصلهٔ انتهایی/ارقام فارسی). */
  normalizePhoneField(): void {
    this.form.phone = normalizePhone(this.form.phone);
  }

  save(): void {
    if (!this.form.name.trim()) {
      this.error.set('نام الزامی است.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    const payload: CreatePersonPayload = {
      name: this.form.name.trim(),
      code: this.form.code?.trim() || null,
      age: this.form.age ?? null,
      phone: normalizePhone(this.form.phone) || null,
      grade: this.form.grade?.trim() || null,
      group: this.form.group || '',
      joinDate: this.form.joinDate || null,
      note: this.form.note?.trim() || null
    };
    const req =
      this.isEdit() && this.editId ? this.auth.updatePerson(this.editId, payload) : this.auth.createPerson(payload);
    req.subscribe({
      next: () => {
        this.busy.set(false);
        this.router.navigate(['/people']);
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(err?.error?.message ?? 'خطا در ذخیره فرد');
      }
    });
  }

  back(): void {
    this.router.navigate(['/people']);
  }
}
