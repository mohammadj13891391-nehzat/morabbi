import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../core/services/api.service';
import { environment } from '../../../environments/environment';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { localOcr } from '../../core/utils/ocr';

interface OcrSample {
  image: string;
  text: string;
  user: string | null;
  at: string;
}

/**
 * آموزش OCR (بازخورد: «بهبود با دست‌خط مربیان»):
 * مربی عکس یادداشت دست‌خط خودش را می‌دهد، متن خودکارِ خوانده‌شده را
 * اصلاح می‌کند و ثبت می‌کند. این جفت (عکس ← متن درست) سوختِ بعدی
 * مدل‌های بینایی سامانه می‌شود.
 */
@Component({
  selector: 'app-ocr-training',
  imports: [CommonModule, FormsModule, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">آموزش خوانش تصویر (OCR)</h1>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <div class="card">
      <h3 class="card-title">
        ثبت نمونه دست‌خط
        <app-help-tip text="هدف: با عکس یادداشت دست‌خط خودتان و تصحیح متنِ خوانده‌شده، به مدل خوانش تصویر یاد می‌دهید دست‌خط مربیان را بهتر بخواند؛ هرچه نمونه‌های دقیق‌تر، خوانش تصاویر در سامانه بهتر می‌شود."></app-help-tip>
      </h3>
      <p class="hint">
        عکس یادداشت را انتخاب کنید. سیستم به‌صورت خودکار متن را می‌خواند
        (روی دست‌خط فارسی ضعیف است) و شما باید آن را اصلاح کنید.
      </p>

      <div class="toolbar-row">
        <label class="btn btn-file">
          انتخاب عکس
          <input type="file" accept="image/*" hidden (change)="onFilePicked($event)" />
        </label>
        <app-help-tip text="عکس واضح و مستقیم (بدون سایه) بگیرید؛ بعد از انتخاب، متن به‌صورت خودکار خوانده و در کادر پایین قرار می‌گیرد." />
      </div>

      <div class="transcribe-hint" *ngIf="reading()">
        <span class="spinner"></span> در حال خواندن تصویر... (روی دست‌خط فارسی ضعیف است — حتماً بازبینی کنید)
      </div>

      <label class="field-label" for="ocr-text">
        متن تصحیح‌شده:
        <app-help-tip text="متنِ خوانده‌شده را واژه‌به‌واژه بخوانید و غلط‌ها را درست کنید؛ همین متنِ اصلاح‌شده به مدل آموزش داده می‌شود."></app-help-tip>
      </label>
      <textarea
        id="ocr-text"
        class="field-textarea"
        [(ngModel)]="text"
        rows="6"
        placeholder="پس از انتخاب عکس، به‌صورت خودکار پر می‌شود — لطفاً ویرایش و تصحیح کنید"
        [disabled]="busy()"
      ></textarea>

      <button class="btn btn-primary" [disabled]="busy() || !imageFile()" (click)="save()">
        ثبت نمونه آموزش
      </button>
      <app-help-tip text="عکس و متنِ تصحیح‌شده را به‌عنوان یک نمونهٔ آموزشی ذخیره می‌کند؛ پس از ثبت، کادر پاک می‌شود و نمونه در جدول «نمونه‌های اخیر» زیر همین‌جا دیده می‌شود." />
    </div>

    <div class="card" style="margin-top: 16px">
      <h3 class="card-title">
        نمونه‌های اخیر ({{ samples().length }})
        <app-help-tip text="ده آخرین نمونۀ ثبت‌شده: متنِ تصحیح‌شده و تاریخ ثبت. اگر فهرست خالی بود یعنی هنوز نمونه‌ای ذخیره نکرده‌اید."></app-help-tip>
      </h3>
      <div class="empty" *ngIf="samples().length === 0">هنوز نمونه‌ای ثبت نشده است.</div>
      <table class="lp-table" *ngIf="samples().length > 0">
        <thead>
          <tr>
            <th>متن تصحیح‌شده</th>
            <th>تاریخ</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let s of samples()">
            <td class="ocr-text">{{ s.text }}</td>
            <td>{{ s.at | date: 'yyyy/MM/dd HH:mm' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .toolbar-row {
      display: flex;
      gap: 12px;
      align-items: center;
      margin: 12px 0;
      flex-wrap: wrap;
    }
    .btn-file {
      cursor: pointer;
      display: inline-block;
    }
    .transcribe-hint {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 14px;
      background: #fff3cd;
      border: 1px solid #ffc107;
      border-radius: 8px;
      margin: 12px 0;
      color: #856404;
    }
    .spinner {
      width: 16px;
      height: 16px;
      border: 2px solid #ffc107;
      border-top-color: transparent;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
    .field-label {
      display: block;
      margin: 12px 0 6px;
      font-weight: 600;
    }
    .ocr-text {
      max-width: 480px;
      word-break: break-word;
      white-space: pre-wrap;
    }
    .field-textarea {
      width: 100%;
      padding: 10px;
      border: 1px solid #ccc;
      border-radius: 8px;
      font-size: 14px;
      resize: vertical;
    }
    .field-textarea:disabled {
      background: var(--lp-surface-2);
    }
    .hint {
      color: var(--lp-muted);
      font-size: 13px;
      margin: 4px 0 12px;
    }
    .btn-primary {
      margin-top: 12px;
    }
    .empty {
      color: var(--lp-muted);
      padding: 16px 0;
    }
  `
})
export class OcrTrainingComponent {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly base = environment.apiUrl;

  readonly reading = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly samples = signal<OcrSample[]>([]);

  text = '';
  readonly imageFile = signal<File | null>(null);

  constructor() {
    this.loadSamples();
  }

  private loadSamples(): void {
    this.http.get(`${this.base}/api/export/ocr-samples`, { params: { limit: '10' } }).subscribe({
      next: (data) => this.samples.set((data as OcrSample[]) ?? []),
      error: () => {}
    });
  }

  onFilePicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      this.error.set('حجم عکس بیش از حد مجاز است (حداکثر ۱۰ مگابایت).');
      return;
    }
    this.imageFile.set(file);
    this.text = '';
    this.error.set(null);
    this.reading.set(true);
    localOcr(file)
      .then((t) => {
        this.text = t;
        if (!t) {
          this.error.set('متنی از تصویر خوانده نشد — عکس واضح‌تری بگیرید یا متن را دستی بنویسید.');
        }
      })
      .catch(() => this.error.set('خوانش تصویر ناموفق بود. اینترنت لازم است؛ می‌توانید متن را دستی بنویسید.'))
      .finally(() => this.reading.set(false));
  }

  save(): void {
    const file = this.imageFile();
    if (!file || !this.text.trim()) return;
    this.busy.set(true);
    this.error.set(null);
    const form = new FormData();
    form.append('file', file);
    form.append('text', this.text);

    this.http.post(`${this.base}/api/export/ocr-samples`, form).subscribe({
      next: () => {
        this.busy.set(false);
        this.info.set('نمونه با موفقیت ثبت شد.');
        this.text = '';
        this.imageFile.set(null);
        this.loadSamples();
        setTimeout(() => this.info.set(null), 4000);
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        this.error.set(err?.error?.message ?? 'ثبت نمونه ناموفق بود.');
      }
    });
  }
}
