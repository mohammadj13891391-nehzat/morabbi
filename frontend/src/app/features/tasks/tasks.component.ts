import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { AuthService } from '../../core/services/api.service';
import { CreateTaskPayload, MorabbiTask } from '../../core/models/morabbi.models';
import { taskPriorityLabel } from '../../core/utils/labels';
import { formatJalali, jalaliFromIso, toFaDigits } from '../../core/utils/jalali';

@Component({
  selector: 'app-tasks',
  imports: [CommonModule, FormsModule, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">کارهای در پیش</h1>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <div class="card">
      <h3 class="card-title">افزودن کار <app-help-tip text="کارها و یادآوری‌های شخصی خودتان اینجا ثبت می‌شود و فقط به خودتان نمایش داده می‌شود؛ مثل دفترچهٔ یادداشت مربی." /></h3>
      <div class="field">
        <label>توضیح کار * <app-help-tip text="بنویسید چه کاری باید انجام شود؛ کوتاه و مشخص. مثلاً «تهیه طرح درس هفته آینده» یا «تماس با خانوادهٔ امیر». این متن ستون اصلی فهرست کارها می‌شود." /></label>
        <input [(ngModel)]="form.text" placeholder="مثلا: تهیه طرح درس هفته آینده" />
      </div>
      <div class="grid-2">
        <div class="field">
          <label>اولویت <app-help-tip text="مهم بودن کار را مشخص کنید: «بالا» قرمز و در اولویت، «پایین» سبز و سبک، «متوسط» حالت عادی. به ترتیب‌شدن فهرست کمکی نمی‌کند ولی سریع می‌فهمید چه چیزی جدی‌تر است." /></label>
          <select [(ngModel)]="form.priority">
            <option value="MED">متوسط</option>
            <option value="HIGH">بالا</option>
            <option value="LOW">پایین</option>
          </select>
        </div>
        <div class="field">
          <label>سررسید (تاریخ) <app-help-tip text="تاریخی که کار باید تا آن روز انجام شود را از تقویم انتخاب کنید؛ اختیاری است و اگر بگذاریدش، در فهرست کنار کار نمایش داده می‌شود." /></label>
          <input type="date" [(ngModel)]="form.due" dir="ltr" />
        </div>
      </div>
      <div class="field">
        <label>سررسید — ساعت (اختیاری) <app-help-tip text="اگر کار ساعت مشخصی دارد (مثلاً جلسه ساعت ۱۸) اینجا وارد کنید؛ فقط وقتی معتبر است که تاریخ سررسید را هم انتخاب کرده باشید." /></label>
        <input type="time" [(ngModel)]="dueTime" dir="ltr" />
        <span class="import-hint">اگر سررسید ساعتی هم لازم دارید وارد کنید؛ خالی گذاشتنش مشکلی ندارد.</span>
      </div>
      <button class="btn" [disabled]="busy()" (click)="add()">افزودن</button>
      <app-help-tip text="کار را با اولویت و سررسید وارد فهرست «کارهای در پیش» می‌کند و فرم را برای ثبت کار بعدی پاک می‌کند. اگر توضیح کار خالی باشد پیام یادآوری می‌بینید." />
    </div>

    <div class="card" style="margin-top: 16px">
      <h3 class="card-title">فهرست کارها <app-help-tip text="همۀ کارهایتان اینجاست. در هر ردیف: تیک بزنید تا کار «انجام‌شده» شود (متن خط‌خورده خاکستری می‌شود)؛ برای حذف، دکمۀ قرمز «حذف» را بزنید و تأیید کنید — حذف برگشت‌پذیر نیست. رنگ برچسب اولویت: قرمز=بالا، سبز=پایین، خنثی=متوسط." /></h3>
      <div class="empty" *ngIf="tasks().length === 0">کاری ثبت نشده است.</div>
      <table class="lp-table" *ngIf="tasks().length > 0">
        <thead>
          <tr>
            <th></th>
            <th>کار</th>
            <th>اولویت</th>
            <th>سررسید</th>
            <th>مربوب</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let t of tasks()">
            <td>
              <input type="checkbox" [checked]="t.done" (change)="toggle(t)" class="check" />
            </td>
            <td [class.done]="t.done">{{ t.text }}</td>
            <td>
              <span
                class="badge"
                [class.badge-rejected]="t.priority === 'HIGH'"
                [class.badge-approved]="t.priority === 'LOW'"
                >{{ taskPriorityLabel(t.priority) }}</span
              >
            </td>
            <td>{{ dueLabel(t.due) }}</td>
            <td>{{ t.instructor?.name ?? '—' }}</td>
            <td class="actions">
              <button class="btn btn-danger btn-sm" (click)="remove(t)">حذف</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .check {
      width: 18px;
      height: 18px;
    }
    .done {
      text-decoration: line-through;
      color: var(--lp-muted);
    }
    .actions {
      display: flex;
      justify-content: flex-end;
    }
  `
})
export class TasksComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly taskPriorityLabel = taskPriorityLabel;

  readonly tasks = signal<MorabbiTask[]>([]);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);

  form: CreateTaskPayload = { text: '', priority: 'MED', due: '' };
  /** ساعت اختیاری سررسید (بازخورد #۲۱) — فقط «HH:mm» یا خالی. */
  dueTime = '';

  ngOnInit(): void {
    this.load();
  }

  /** نمایش سررسید: تاریخ شمسی + ساعت (در صورت وجود). */
  dueLabel(due: string | null | undefined): string {
    if (!due) return '—';
    const j = jalaliFromIso(due);
    if (!j) return due;
    let s = formatJalali(j);
    const tm = /T(\d{2}):(\d{2})/.exec(due);
    if (tm) s += ` ساعت ${toFaDigits(tm[1])}:${toFaDigits(tm[2])}`;
    return s;
  }

  load(): void {
    this.auth.getTasks().subscribe({
      next: (list) => this.tasks.set(list),
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت کارها')
    });
  }

  add(): void {
    if (!this.form.text.trim()) {
      this.error.set('توضیح کار الزامی است.');
      return;
    }
    const date = this.form.due?.trim() || '';
    const time = this.dueTime?.trim() || '';
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      this.error.set('تاریخ سررسید نامعتبر است.');
      return;
    }
    if (!date && time) {
      this.error.set('برای ساعت سررسید، اول تاریخ را هم انتخاب کنید.');
      return;
    }
    if (time && !/^\d{2}:\d{2}$/.test(time)) {
      this.error.set('ساعت سررسید نامعتبر است.');
      return;
    }
    const due = date ? (time ? `${date}T${time}` : date) : null;
    this.busy.set(true);
    this.error.set(null);
    this.auth
      .createTask({ text: this.form.text.trim(), priority: this.form.priority, due })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.info.set('کار اضافه شد.');
          this.form = { text: '', priority: 'MED', due: '' };
          this.dueTime = '';
          this.load();
        },
        error: (err) => {
          this.busy.set(false);
          this.error.set(err?.error?.message ?? 'خطا در افزودن کار');
        }
      });
  }

  toggle(t: MorabbiTask): void {
    this.auth.toggleTask(t.id, !t.done).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در تغییر وضعیت کار')
    });
  }

  remove(t: MorabbiTask): void {
    if (!window.confirm('این کار حذف شود؟')) return;
    this.auth.deleteTask(t.id).subscribe({
      next: () => {
        this.info.set('کار حذف شد.');
        this.load();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در حذف کار')
    });
  }
}
