import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { AuthService } from '../../core/services/api.service';
import { AwardRecognitionPayload, BoardEntry, PointTransaction, Recognition } from '../../core/models/morabbi.models';
import { formatDate as formatDateFn, roleLabel as roleLabelFn } from '../../core/utils/labels';

@Component({
  selector: 'app-recognition',
  imports: [CommonModule, FormsModule, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">تشویق‌ها و امتیازها</h1>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <div class="tabs">
      <button [class.active]="tab() === 'board'" (click)="tab.set('board')">تابلو افتخارات</button>
      <button [class.active]="tab() === 'list'" (click)="tab.set('list')">فهرست تشویق‌ها</button>
      <button [class.active]="tab() === 'award'" (click)="tab.set('award')" *ngIf="auth.canEvaluate()">
        اعطای تشویق
      </button>
      <button [class.active]="tab() === 'points'" (click)="tab.set('points')" *ngIf="auth.isStaff()">امتیازها</button>
      <app-help-tip text="این دکمه‌ها فقط بین بخش‌ها جابه‌جا می‌کنند: «تابلو افتخارات» رتبه‌بندی افراد بر اساس امتیاز، «فهرست تشویق‌ها» تاریخچۀ تمام تشویق‌های اهداشده، و اگر مجاز باشید «اعطای تشویق» برای ثبت تشویق جدید و «امتیازها» برای دیدن ریز تراکنش‌های امتیازی یک کاربر." />
    </div>

    <div class="card" *ngIf="tab() === 'board'">
      <app-help-tip text="رتبه‌بندی بر اساس مجموع امتیاز: هر نفر چند امتیاز از طرح‌درس، گزارش، ارزیابی و تشویق‌ها گرفته است. ستون «تشویق» تعداد تشویق‌های اهداشده به آن فرد است؛ برای ریز امتیازهای هر نفر به تب «امتیازها» بروید." />
      <div class="empty" *ngIf="board().length === 0">ورودی‌ای یافت نشد.</div>
      <table class="lp-table" *ngIf="board().length > 0">
        <thead>
          <tr>
            <th>#</th>
            <th>نام</th>
            <th>نقش</th>
            <th>شعبه</th>
            <th>امتیاز</th>
            <th>تشویق</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let e of board(); let i = index">
            <td>{{ i + 1 }}</td>
            <td>{{ e.name }}</td>
            <td>{{ roleLabel(e.role) }}</td>
            <td>{{ e.branchName || '—' }}</td>
            <td>
              <strong>{{ e.totalPoints }}</strong>
            </td>
            <td>{{ e.recognitionsCount }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="card" *ngIf="tab() === 'list'">
      <app-help-tip text="تاریخچۀ تمام تشویق‌های اهداشده: چه کسی، چه عنوانی، در چه سطحی و توسط چه کسی اعطا کرده. برچسب «سطح» مراتب تشویق را نشان می‌دهد (مثلاً ممتاز، برگزیده و…)." />
      <div class="empty" *ngIf="recognitions().length === 0">تشویقی ثبت نشده است.</div>
      <table class="lp-table" *ngIf="recognitions().length > 0">
        <thead>
          <tr>
            <th>تاریخ</th>
            <th>دریافت‌کننده</th>
            <th>عنوان</th>
            <th>سطح</th>
            <th>توضیحات</th>
            <th>اعطاکننده</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let r of recognitions()">
            <td>{{ formatDate(r.createdAt) }}</td>
            <td>{{ r.user?.name ?? '—' }}</td>
            <td>{{ r.title }}</td>
            <td>
              <span class="badge">{{ r.level }}</span>
            </td>
            <td>{{ r.description || '—' }}</td>
            <td>{{ r.awardedBy || '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="card" *ngIf="tab() === 'award'">
      <h3 class="card-title">اعطای تشویق</h3>
      <div class="field">
        <label>دریافت‌کننده <app-help-tip text="فرد مورد نظر را از فهرست شعب/کاربران انتخاب کنید؛ فقط کسی می‌تواند تشویق بگیرد که در این فهرست دیده می‌شود." /></label>
        <select [(ngModel)]="awardForm.userId">
          <option [ngValue]="null">انتخاب کنید</option>
          <option *ngFor="let u of board()" [ngValue]="u.id">{{ u.name }} — {{ roleLabel(u.role) }}</option>
        </select>
      </div>
      <div class="grid-2">
        <div class="field">
          <label>عنوان * <app-help-tip text="نام تشویق را بنویسید؛ کوتاه و افتخارآمیز. مثلاً «مربی برتر ماه» یا «پیگیرترین مربی حلقه». این عنوان در تابلو و فهرست تشویق‌ها نمایش داده می‌شود." /></label>
          <input [(ngModel)]="awardForm.title" />
        </div>
        <div class="field">
          <label>سطح <app-help-tip text="مرتبۀ تشویق را بنویسید؛ مثلاً «برنزی/نقره‌ای/طلایی» یا «ممتاز». اگر خالی بگذارید، تشویق بدون سطح ثبت می‌شود." /></label>
          <input [(ngModel)]="awardForm.level" placeholder="مثلا: ممتاز" />
        </div>
      </div>
      <div class="field">
        <label>توضیحات <app-help-tip text="دلیل تشویق را در یکی دو جمله بنویسید؛ مثلاً «به‌خاطر حضور کامل در جلسات و پیگیری تکالیف». این متن به‌عنوان یادبود برای دریافت‌کننده می‌ماند." /></label>
        <textarea [(ngModel)]="awardForm.description"></textarea>
      </div>
      <div class="grid-2">
        <div class="field">
          <label>دوره <app-help-tip text="بازۀ زمانی تشویق را بنویسید تا بعداً مشخص باشد مربوط به کدام دوره است؛ معمولاً سال/ماه شمسی، مثلاً «۱۴۰۴/۰۷»." /></label>
          <input [(ngModel)]="awardForm.period" placeholder="مثلا: ۱۴۰۴/۰۷" />
        </div>
        <div class="field">
          <label>امتیاز <app-help-tip text="اگر این تشویق همراه با امتیاز است، عدد آن را وارد کنید تا به مجموع امتیازات فرد اضافه شود؛ اگر تشویق صرفاً معنوی است صفر بگذارید." /></label>
          <input type="number" [(ngModel)]="awardForm.points" dir="ltr" />
        </div>
      </div>
      <button class="btn" [disabled]="busy()" (click)="award()">اعطا</button>
      <app-help-tip text="تشویق را ثبت می‌کند: به فهرست تشویق‌ها و تابلو اضافه می‌شود، به دریافت‌کننده اطلاع داده می‌شود و اگر امتیاز وارد کرده باشید به مجموع امتیازاتش افزوده می‌گردد. فرم هم برای اعطای بعدی پاک می‌شود." />
    </div>

    <div class="card" *ngIf="tab() === 'points'">
      <div class="field" style="max-width: 320px">
        <label>کاربر <app-help-tip text="با انتخاب یک نفر، ریز تمام تراکنش‌های امتیازی او نمایش داده می‌شود؛ عدد سبز یعنی امتیاز گرفته و قرمز یعنی از امتیازاتش کم شده است." /></label>
        <select [(ngModel)]="pointsUserId" (change)="loadPoints()">
          <option [ngValue]="null">انتخاب کنید</option>
          <option *ngFor="let u of board()" [ngValue]="u.id">{{ u.name }} — {{ roleLabel(u.role) }}</option>
        </select>
      </div>
      <div class="empty" *ngIf="points().length === 0">ترازوردی در حال حاضر موجود نیست.</div>
      <table class="lp-table" *ngIf="points().length > 0">
        <thead>
          <tr>
            <th>تاریخ</th>
            <th>مبلغ</th>
            <th>دلیل</th>
            <th>توضیحات</th>
            <th>اعطاکننده</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let t of points()">
            <td>{{ formatDate(t.createdAt) }}</td>
            <td>
              <strong [style.color]="t.amount >= 0 ? 'var(--lp-success)' : 'var(--lp-danger)'">{{ t.amount }}</strong>
            </td>
            <td>{{ t.reason }}</td>
            <td>{{ t.description || '—' }}</td>
            <td>{{ t.awardedBy || '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `
})
export class RecognitionComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly roleLabel = roleLabelFn;
  readonly formatDate = formatDateFn;

  readonly tab = signal<'board' | 'list' | 'award' | 'points'>('board');
  readonly board = signal<BoardEntry[]>([]);
  readonly recognitions = signal<Recognition[]>([]);
  readonly points = signal<PointTransaction[]>([]);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);

  awardForm: AwardRecognitionPayload = { userId: 0, level: '', title: '', description: '', period: '', points: 0 };
  pointsUserId: number | null = null;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.auth.getRecognitionBoard().subscribe({
      next: (b) => this.board.set(b),
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت تابلو')
    });
    this.auth.getRecognitions().subscribe({
      next: (r) => this.recognitions.set(r),
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت تشویق‌ها')
    });
  }

  loadPoints(): void {
    if (this.pointsUserId) {
      this.auth.getPoints(this.pointsUserId).subscribe({
        next: (p) => this.points.set(p),
        error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت امتیازها')
      });
    }
  }

  award(): void {
    if (!this.awardForm.userId || this.awardForm.userId <= 0) {
      this.error.set('دریافت‌کننده را انتخاب کنید.');
      return;
    }
    if (!this.awardForm.title.trim()) {
      this.error.set('عنوان تشویق الزامی است.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.auth.awardRecognition(this.awardForm).subscribe({
      next: () => {
        this.busy.set(false);
        this.info.set('تشویق با موفقیت اعطا شد.');
        this.awardForm = { userId: 0, level: '', title: '', description: '', period: '', points: 0 };
        this.load();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(err?.error?.message ?? 'خطا در اعطای تشویق');
      }
    });
  }
}
