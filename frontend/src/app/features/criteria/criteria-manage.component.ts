import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EvaluationCriteria } from '../../core/models/morabbi.models';
import { AuthService } from '../../core/services/api.service';
import { HelpTipComponent } from '../../shared/help-tip.component';

/**
 * مدیریت معیارهای ارزیابی (فقط admin/manager — backend هم Roles = AdminManager می‌خواهد).
 * فهرست + ویرایش درجا + حذف + افزودن.
 */
@Component({
  selector: 'app-criteria-manage',
  imports: [CommonModule, FormsModule, HelpTipComponent],
  styles: [
    `
      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 13px;
      }
      th,
      td {
        padding: 8px 10px;
        text-align: right;
        border-bottom: 1px solid var(--lp-border, #e2e8f0);
        vertical-align: middle;
      }
      th {
        color: var(--lp-muted, #64748b);
        font-weight: 600;
      }
      td input,
      td textarea {
        width: 100%;
        box-sizing: border-box;
      }
      .row-actions {
        display: flex;
        gap: 6px;
        white-space: nowrap;
      }
      .w-num {
        width: 70px;
      }
      .type-tabs {
        display: flex;
        gap: 8px;
        margin-bottom: 12px;
      }
      .type-tabs button.active {
        background: #4f46e5;
        color: #fff;
        border-color: #4f46e5;
      }
      .add-form {
        display: grid;
        grid-template-columns: 1fr 90px 1.5fr auto;
        gap: 8px;
        align-items: end;
        margin-bottom: 16px;
      }
      @media (max-width: 768px) {
        .add-form {
          grid-template-columns: 1fr;
        }
      }
      label {
        display: block;
        font-size: 11px;
        color: var(--lp-muted, #64748b);
        margin-bottom: 4px;
      }
    `,
  ],
  template: `
    <div class="page-header">
      <h1>معیارهای ارزیابی</h1>
      <div class="hint">تعریف و ویرایش معیارهای نمره‌دهی گزارش و طرح درس</div>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <div class="card">
      <div class="type-tabs">
        <button
          type="button"
          class="btn btn-sm"
          [class.active]="type() === 'REPORT'"
          (click)="setType('REPORT')"
        >
          گزارش
        </button>
        <app-help-tip text="معیارهای نمره‌دهی «گزارش» را می‌بینید؛ همان‌هایی که ارزیاب هنگام ثبت گزارش ارزیابی پر می‌کند." />
        <button
          type="button"
          class="btn btn-sm"
          [class.active]="type() === 'LESSON_PLAN'"
          (click)="setType('LESSON_PLAN')"
        >
          طرح درس
        </button>
        <app-help-tip text="با این دکمه به فهرست معیارهای ارزیابی «طرح درس» می‌روید؛ معیارهای این دو نوع از هم جدا هستند و روی هم اثر نمی‌گذارند." />
      </div>

      <form class="add-form" (ngSubmit)="create()">
        <div>
          <label>عنوان معیار <app-help-tip text="یک نام کوتاه و گویا برای معیار بنویسید، مثلاً «انسجام محتوا»؛ همین عنوان در فرم ارزیابی به ارزیاب نشان داده می‌شود."></app-help-tip></label>
          <input type="text" name="title" [(ngModel)]="draft.title" placeholder="مثلاً: انسجام محتوا" />
        </div>
        <div>
          <label>وزن <app-help-tip text="وزن یعنی سهم این معیار در نمرهٔ نهایی ارزیابی: نمرهٔ هر معیار در وزنش ضرب و سپس میانگین وزنی گرفته می‌شود؛ پس معیار با وزن ۲ دو برابر معیار با وزن ۱ روی نتیجه اثر دارد. عددی بین ۱ تا ۱۰۰ بگذارید."></app-help-tip></label>
          <input type="number" class="w-num" name="weight" min="1" max="100" [(ngModel)]="draft.weight" />
        </div>
        <div>
          <label>توضیح (اختیاری) <app-help-tip text="در صورت نیاز یک خط توضیح بنویسید تا ارزیاب بداند دقیقاً چه چیزی را باید در این معیار بسنجد؛ زیر عنوان معیار نمایش داده می‌شود."></app-help-tip></label>
          <input type="text" name="description" [(ngModel)]="draft.description" />
        </div>
        <button class="btn" type="submit" [disabled]="busy() || !draft.title.trim()">افزودن</button>
        <app-help-tip text="معیار تازه را با عنوان و وزن وارد همین فهرست می‌کند و بلافاصله در فرم‌های ارزیابی قابل‌استفاده می‌شود." />
      </form>

      <div *ngIf="loading()" class="hint">در حال بارگذاری...</div>
      <div *ngIf="!loading() && list().length === 0" class="empty">معیاری برای این نوع ثبت نشده است.</div>

      <table *ngIf="list().length">
        <thead>
          <tr>
            <th>عنوان</th>
            <th>وزن <app-help-tip text="سهم هر معیار در نمرهٔ نهایی؛ نمره‌ها به‌صورت وزنی میانگین می‌شوند، پس هرچه وزن بزرگ‌تر، تأثیر آن معیار روی نتیجهٔ ارزیابی بیشتر است."></app-help-tip></th>
            <th>فعال <app-help-tip text="✅ یعنی معیار فعال است و در فرم ارزیابی دیده می‌شود؛ ⛔ یعنی موقتاً از نمره‌دهی کنار رفته ولی حذف نشده — با تیکِ حالت ویرایش دوباره فعالش می‌کنید."></app-help-tip></th>
            <th>شرح سطوح <app-help-tip text="توضیح سطح‌های عملکرد (مثلاً ضعیف/متوسط/عالی) برای راهنمایی ارزیاب هنگام نمره‌دادن؛ اگر خالی باشد «—» نشان داده می‌شود."></app-help-tip></th>
            <th><app-help-tip text="«ویرایش» همان ردیف را به فرم تبدیل می‌کند (عنوان، وزن، تیک فعال/غیرفعال و شرح سطوح)؛ سپس «ذخیره» تغییرات را روی سرور ثبت و «انصراف» بدون تغییر برمی‌گرداند. «حذف» پس از تأیید شما، معیار را برای همیشه حذف می‌کند."></app-help-tip></th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let c of list()">
            <ng-container *ngIf="editingId() !== c.id; else editRow">
              <td>
                {{ c.title }}
                <div class="hint" style="margin: 0" *ngIf="c.description">{{ c.description }}</div>
              </td>
              <td>{{ c.weight }}</td>
              <td>{{ c.active ? '✅' : '⛔' }}</td>
              <td class="hint">{{ c.rubricLevels || '—' }}</td>
              <td>
                <div class="row-actions">
                  <button type="button" class="btn btn-secondary btn-sm" (click)="startEdit(c)">ویرایش</button>
                  <button type="button" class="btn btn-danger btn-sm" (click)="remove(c)">حذف</button>
                </div>
              </td>
            </ng-container>
            <ng-template #editRow>
              <td><input type="text" [(ngModel)]="editDraft.title" /></td>
              <td><input type="number" class="w-num" [(ngModel)]="editDraft.weight" /></td>
              <td>
                <input type="checkbox" [(ngModel)]="editDraft.active" />
              </td>
              <td><input type="text" [(ngModel)]="editDraft.rubricLevels" /></td>
              <td>
                <div class="row-actions">
                  <button type="button" class="btn btn-sm" [disabled]="busy()" (click)="saveEdit(c)">ذخیره</button>
                  <button type="button" class="btn btn-secondary btn-sm" (click)="editingId.set(null)">انصراف</button>
                </div>
              </td>
            </ng-template>
          </tr>
        </tbody>
      </table>
    </div>
  `,
})
export class CriteriaManageComponent {
  readonly auth = inject(AuthService);

  readonly type = signal<'REPORT' | 'LESSON_PLAN'>('REPORT');
  readonly list = signal<EvaluationCriteria[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly editingId = signal<number | null>(null);

  draft: { title: string; weight: number; description: string } = { title: '', weight: 10, description: '' };
  editDraft: { title: string; weight: number; active: boolean; rubricLevels: string } = {
    title: '',
    weight: 10,
    active: true,
    rubricLevels: ''
  };

  constructor() {
    this.load();
  }

  setType(t: 'REPORT' | 'LESSON_PLAN'): void {
    this.type.set(t);
    this.editingId.set(null);
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.auth.getCriteria(this.type()).subscribe({
      next: (list) => {
        this.list.set(list ?? []);
        this.loading.set(false);
      },
      error: (e) => {
        this.loading.set(false);
        this.error.set('دریافت معیارها ناموفق بود: ' + (e?.error?.message ?? e?.message ?? ''));
      }
    });
  }

  create(): void {
    const title = this.draft.title.trim();
    if (!title) return;
    this.busy.set(true);
    this.error.set(null);
    this.auth
      .createCriterion({
        type: this.type(),
        title,
        description: this.draft.description.trim() || null,
        weight: this.draft.weight
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.info.set('معیار افزوده شد.');
          this.draft = { title: '', weight: 10, description: '' };
          this.load();
        },
        error: (e) => {
          this.busy.set(false);
          this.error.set(e?.error?.message ?? 'افزودن معیار ناموفق بود.');
        }
      });
  }

  startEdit(c: EvaluationCriteria): void {
    this.editingId.set(c.id);
    this.editDraft = {
      title: c.title,
      weight: c.weight,
      active: c.active,
      rubricLevels: c.rubricLevels
    };
  }

  saveEdit(c: EvaluationCriteria): void {
    if (!this.editDraft.title.trim()) return;
    this.busy.set(true);
    this.error.set(null);
    this.auth
      .updateCriterion(c.id, {
        title: this.editDraft.title.trim(),
        weight: this.editDraft.weight,
        active: this.editDraft.active,
        rubricLevels: this.editDraft.rubricLevels
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.editingId.set(null);
          this.info.set('معیار ذخیره شد.');
          this.load();
        },
        error: (e) => {
          this.busy.set(false);
          this.error.set(e?.error?.message ?? 'ذخیره معیار ناموفق بود.');
        }
      });
  }

  remove(c: EvaluationCriteria): void {
    if (!confirm(`معیار «${c.title}» حذف شود؟`)) return;
    this.busy.set(true);
    this.error.set(null);
    this.auth.deleteCriterion(c.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.info.set('معیار حذف شد.');
        this.load();
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(e?.error?.message ?? 'حذف معیار ناموفق بود.');
      }
    });
  }
}
