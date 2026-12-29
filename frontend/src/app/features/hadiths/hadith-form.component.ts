import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { CreateHadithPayload } from '../../core/models/morabbi.models';
import { HelpTipComponent } from '../../shared/help-tip.component';

@Component({
  selector: 'app-hadith-form',
  imports: [CommonModule, FormsModule, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">{{ isEdit() ? 'ویرایش حدیث' : 'افزودن حدیث' }}</h1>
      <button class="btn btn-secondary" (click)="back()">بازگشت</button>
      <app-help-tip text="بدون ذخیره به فهرست احادیث برمی‌گردید؛ آنچه نوشته‌اید ثبت نمی‌شود، پس اگر زحمت کشیده‌اید اول «ذخیره» را بزنید." />
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <div class="card">
      <div class="grid-2">
        <div class="field">
          <label>منبع * <app-help-tip text="نام کتاب روایت را بنویسید، مثلاً «کافى شیعی» یا «مکارم اخلاق». در برچسب کارت و ارجاع نمایش داده می‌شود؛ قالب ارجاع نمونه: «مکارم اخلاق، ح۱۲۴»."></app-help-tip></label>
          <input [(ngModel)]="form.source" placeholder="مثلا: کافى شیعی" />
        </div>
        <div class="field">
          <label>راوی <app-help-tip text="کسی که روایت را نقل کرده بنویسید (اختیاری)، مثلاً «زراره» یا «امام صادق علیه‌السلام»؛ به پیدا شدن روایت در جستجو کمک می‌کند."></app-help-tip></label>
          <input [(ngModel)]="form.narrator" />
        </div>
      </div>
      <div class="field">
        <label>متن اصلی * <app-help-tip text="متن عربی روایت را دقیقاً از منبع اینجا بگذارید؛ همین متن در کارت‌ها و «متن کامل» نمایش داده می‌شود."></app-help-tip></label>
        <textarea [(ngModel)]="form.textAr" style="min-height: 100px" dir="rtl"></textarea>
      </div>
      <div class="field">
        <label>ترجمه / متن فارسی (اختیاری) <app-help-tip text="ترجمۀ روان فارسی روایت (اختیاری)؛ اگر خالی بگذارید، کاربران پیام «ترجمه‌ای ثبت نشده» را می‌بینند و فقط عربی نمایش داده می‌شود."></app-help-tip></label>
        <textarea [(ngModel)]="form.textFa" style="min-height: 80px" dir="rtl"></textarea>
      </div>
      <div class="field">
        <label>موضوع <app-help-tip text="یکی‌دو کلمه موضوع (مثلاً «حجاب»، «صبر») بنویسید تا برچسب کارت شود و در جستجو به کار آید."></app-help-tip></label>
        <input [(ngModel)]="form.topic" />
      </div>
      <button class="btn" [disabled]="busy()" (click)="save()">{{ isEdit() ? 'ذخیره' : 'افزودن' }}</button>
      <app-help-tip text="روایت را روی سرور ذخیره می‌کند و شما را به فهرست احادیث می‌برد؛ تا زدن این دکمه چیزی ثبت نمی‌شود و کادرهای ستاره‌دار الزامی‌اند." />
    </div>
  `
})
export class HadithFormComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly isEdit = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);

  editId: number | null = null;
  form: CreateHadithPayload = { source: '', narrator: '', textAr: '', textFa: null, topic: null };

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.editId = +id;
      this.isEdit.set(true);
      this.auth.getHadith(this.editId).subscribe({
        next: (h) => {
          if (!h) {
            this.error.set('حدیث یافت نشد.');
            return;
          }
          this.form = {
            source: h.source,
            narrator: h.narrator,
            textAr: h.textAr,
            textFa: h.textFa ?? null,
            topic: h.topic ?? null
          };
        },
        error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت حدیث')
      });
    }
  }

  save(): void {
    if (!this.form.source.trim() || !this.form.textAr.trim()) {
      this.error.set('منبع و متن اصلی الزامی است.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    const payload: CreateHadithPayload = {
      source: this.form.source.trim(),
      narrator: this.form.narrator?.trim() || '',
      textAr: this.form.textAr.trim(),
      textFa: this.form.textFa?.trim() || null,
      topic: this.form.topic?.trim() || null
    };
    const req =
      this.isEdit() && this.editId ? this.auth.updateHadith(this.editId, payload) : this.auth.createHadith(payload);
    req.subscribe({
      next: () => {
        this.busy.set(false);
        this.router.navigate(['/hadiths']);
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(err?.error?.message ?? 'خطا در ذخیره حدیث');
      }
    });
  }

  back(): void {
    this.router.navigate(['/hadiths']);
  }
}
