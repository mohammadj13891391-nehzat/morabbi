import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { AuthService } from '../../core/services/api.service';
import { PushService } from '../../core/services/push.service';
import { Branch, BranchManagerInfo, EvaluationTrendPoint } from '../../core/models/morabbi.models';
import {
  BRANCH_REQUIRED_ROLES,
  REQUESTABLE_ROLES,
  formatDate as formatDateFn,
  roleLabel as roleLabelFn,
  statusLabel as statusLabelFn
} from '../../core/utils/labels';

@Component({
  selector: 'app-profile',
  imports: [CommonModule, FormsModule, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">پروفایل</h1>
    </div>

    <div class="grid-2">
      <div class="card" *ngIf="auth.user()">
        <h3 class="card-title">مشخصات حساب <app-help-tip text="اینجا اطلاعات هویتی و حسابی شما نشان داده می‌شود: نام، تلفن، کد ملی، نقش فعلی، وضعیت تأیید حساب، مجموع امتیازها و تعداد تشویق‌ها. اگر چیزی اشتباه بود با مسؤول شعبه یا مدیر سامانه هماهنگ کنید." /></h3>
        <dl class="kv">
          <dt>نام</dt>
          <dd>{{ auth.user()!.name }}</dd>
          <dt>تلفن</dt>
          <dd dir="ltr">{{ auth.user()!.phone }}</dd>
          <dt>کد ملی</dt>
          <dd dir="ltr">{{ auth.user()!.nationalId || '—' }}</dd>
          <dt>نقش</dt>
          <dd>{{ roleLabel(auth.user()!.role) }}</dd>
          <dt>وضعیت تأیید</dt>
          <dd>{{ auth.user()!.approvalStatus }}</dd>
          <dt>امتیاز کل</dt>
          <dd>{{ auth.user()!.totalPoints }}</dd>
          <dt>تشویق‌ها</dt>
          <dd>{{ auth.user()!.recognitionsCount }}</dd>
        </dl>
      </div>

      <div class="card">
        <h3 class="card-title">تغییر رمز عبور <app-help-tip text="هر از گاهی رمز خود را عوض کنید تا حساب‌تان امن بماند. پس از تغییر، با همان دستگاه وارد می‌مانید ولی در دستگاه‌های دیگر باید با رمز جدید وارد شوید." /></h3>
        <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
        <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>
        @if (ssoOnlyAccount()) {
          <p class="hint">
            حساب شما از طریق <b>نهضت‌پلس</b> وارد می‌شود و رمز جداگانه‌ای در مورابی ندارد.
            برای تغییر رمز، در سامانهٔ نهضت‌پلس اقدام کنید؛ دفعۀ بعد با همان رمز جدید وارد می‌شوید.
          </p>
        } @else {
        <form (ngSubmit)="change()">
          <div class="field">
            <label>رمز فعلی <app-help-tip text="رمزی که همین حالا با آن وارد شده‌اید را وارد کنید؛ برای تأیید این است که شما صاحب حساب هستید." /></label>
            <input name="old" type="password" [(ngModel)]="oldPassword" required />
          </div>
          <div class="field">
            <label>رمز جدید <app-help-tip text="یک رمز تازه و حدس‌زده‌نشده انتخاب کنید؛ پیشنهاد: ترکیب حروف، عدد و نماد به‌جز تاریخ تولد و شماره تلفن. از این لحظه با همین رمز وارد می‌شوید." /></label>
            <input name="new" type="password" [(ngModel)]="newPassword" required />
          </div>
          <button class="btn" [disabled]="busy()">تغییر رمز</button>
          <app-help-tip text="با زدن این دکمه، رمز فعلی بررسی و رمز جدید ذخیره می‌شود؛ در صورت موفقیت پیام تأیید می‌بینید و اگر رمز فعلی اشتباه باشد خطا نمایش داده می‌شود." />
        </form>
        }
      </div>

      <div class="card">
        <h3 class="card-title">حریم خصوصی فعالیت‌ها <app-help-tip text="خلاصۀ اینکه هر کس چه چیزی از شما می‌بیند؛ نگران دیده‌شدن کارهایتان توسط دیگر مربی‌ها نباشید — فقط کادر تربیتی شعبه خودتان دسترسی دارد." /></h3>
        <p class="hint">
          گزارش‌ها و طرح‌درس‌های شما فقط برای کادر تربیتی شعبهٔ خودتان و مسؤول سامانه قابل
          مشاهده است؛ سایر کاربران چیزی نمی‌بینند. وظایف و خاطرات شما خصوصی است. بازخوردی که
          در فهرست عمومی می‌فرستید بدون نمایش نام شماست.
        </p>
      </div>
    </div>

    <div class="card">
      <h3 class="card-title">ارتباط با مسؤول شعبه <app-help-tip text="شماره تماس مسؤول(ین) شعبهٔ خودتان اینجاست. روی دکمۀ شماره بزنید تا با گوشی مستقیم زنگ بزنید، یا «کپی تلفن» را بزنید تا شماره در حافظه کپی شود و هر جا خواستید استفاده کنید (چند لحظه «کپی شد ✓» می‌بینید)." /></h3>
      <div class="alert alert-error" *ngIf="contactError()">{{ contactError() }}</div>
      <div class="empty" *ngIf="branchManagers().length === 0">
        هنوز مسؤول شعبه‌ای برای شعبهٔ شما ثبت نشده است.
      </div>
      <div class="contact-list" *ngIf="branchManagers().length > 0">
        <div class="contact-row" *ngFor="let m of branchManagers()">
          <div class="contact-info">
            <span class="contact-name">{{ m.name }}</span>
            <span class="contact-role">{{ roleLabel(m.role) }}</span>
          </div>
          <a class="btn btn-secondary btn-sm" dir="ltr" [href]="'tel:' + m.phone">{{ m.phone }}</a>
          <button class="btn btn-sm" (click)="copyPhone(m.phone)">{{ copiedPhone() === m.phone ? 'کپی شد ✓' : 'کپی تلفن' }}</button>
        </div>
      </div>
    </div>

    <div class="card">
      <h3 class="card-title">نقش دوم (با تأیید مدیر) <app-help-tip text="اگر مسئولیت دوم دارید، اینجا درخواست دهید تا مدیر تأیید کند؛ پس از تأیید می‌توانید بین نقش اصلی و دوم جابه‌جا (سوییچ) شوید و دسترسی هر نقش جدا فعال می‌شود." /></h3>
      <p class="hint">
        اگر در کنار نقش اصلی، مسئولیت دیگری دارید (مثلاً مربی هستید و مسئول شعبه هم شده‌اید)،
        نقش دوم را درخواست کنید؛ پس از تأیید مدیر، دسترسی آن برای شما فعال می‌شود.
      </p>

      <div class="alert alert-success" *ngIf="secondRoleText()">
        نقش دوم فعلی: {{ secondRoleText() }}
        <app-help-tip text="وضعیت نقش دوم این‌جاست: «تأییدشده» یعنی دسترسی آن برایتان فعال است، «در انتظار تأیید مدیر» یعنی درخواست ثبت شده و باید صبر کنید، «ردشده» یعنی می‌توانید با توضیح بهتر دوباره درخواست دهید." />
      </div>

      <div class="grid-2">
        <div class="field">
          <label>نقش دوم مورد نظر <app-help-tip text="نقشی که می‌خواهید در کنار نقش فعلی‌تان داشته باشید را انتخاب کنید؛ نقش فعلی‌تان در فهرست نیست چون نیازی به درخواست ندارد." /></label>
          <select name="secondRole" [(ngModel)]="secondRole" (ngModelChange)="onSecondRoleChange()">
            <option *ngFor="let r of secondRoleOptions" [value]="r">{{ roleLabel(r) }}</option>
          </select>
        </div>
        <div class="field" *ngIf="secondNeedsBranch()">
          <label>شعبه <span class="req">(ضروری)</span> <app-help-tip text="این نقش به شعبه نیاز دارد؛ شعبه‌ای که قرار است در آن مسئولیت دوم داشته باشید را انتخاب کنید، وگرنه درخواست ثبت نمی‌شود." /></label>
          <select name="secondBranch" [(ngModel)]="secondBranchId">
            <option [ngValue]="null">— انتخاب شعبه —</option>
            <option *ngFor="let b of branches()" [ngValue]="b.id">{{ b.name }}</option>
          </select>
        </div>
      </div>

      <div class="field">
        <label>توضیح برای مدیر (اختیاری) <app-help-tip text="در یکی دو جمله بنویسید چرا به این نقش نیاز دارید؛ مثلاً «در حلقۀ خواهران به مربی یار نیاز است». این متن به مدیر نمایش داده می‌شود و به تصمیمش کمک می‌کند." /></label>
        <input name="secondReason" [(ngModel)]="secondReason" placeholder="مثلاً: در حلقۀ خواهران به مربی یار نیاز است" />
      </div>

      <button class="btn" [disabled]="secondBusy() || (secondNeedsBranch() && secondBranchId === null)" (click)="requestSecond()">
        {{ auth.user()?.secondRole ? 'به‌روزرسانی درخواست نقش دوم' : 'ثبت درخواست نقش دوم' }}
      </button>
      <app-help-tip text="درخواست شما برای تأیید به مدیر ارسال می‌شود و پیام «در انتظار تأیید» را می‌بینید؛ اگر قبلاً نقش دوم داشته‌اید، همین دکمه درخواست قبلی را به‌روزرسانی می‌کند. پس از تأیید مدیر، دسترسی نقش دوم برایتان فعال می‌شود." />
      <p class="hint" *ngIf="secondInfo()">{{ secondInfo() }}</p>
    </div>

    <div class="card">
      <h3 class="card-title">اعلان‌های فوری <app-help-tip text="با فعال‌کردن این گزینه، پیام‌های مهم سیستم (تأیید طرح، تشویق، وظیفهٔ جدید…) به‌صورت نوتیفیکیشن روی گوشی یا کامپیوترتان می‌آید، حتی وقتی صفحه باز نیست." /></h3>
      <div class="alert" *ngIf="!push.supported">مرورگر شما از اعلان‌های فوری پشتیبانی نمی‌کند.</div>
      <div *ngIf="push.supported">
        <div class="alert alert-success" *ngIf="push.enabled()">
          اعلان‌های فوری فعال است؛ پیام‌های سیستم مستقیم روی دستگاه شما نمایش داده می‌شوند.
        </div>
        <div class="alert" *ngIf="!push.enabled() && !push.error()">اعلان‌های فوری در حال حاضر غیرفعال است.</div>
        <div class="alert alert-error" *ngIf="push.error()">{{ push.error() }}</div>
        <button class="btn" [disabled]="push.busy()" (click)="togglePush()">
          {{ push.enabled() ? 'غیرفعال‌کردن اعلان‌های فوری' : 'فعال‌کردن اعلان‌های فوری' }}
        </button>
        <app-help-tip text="این دکمه وضعیت اعلان‌ها را عوض می‌کند؛ با فعال‌سازی، مرورگر از شما اجازهٔ نمایش نوتیفیکیشن می‌خواهد — اگر «اجازه دادن» را زدید، از این پس پیام‌ها مستقیم روی دستگاه می‌آید و با زدن دوبارهٔ دکمه، کاملاً خاموش می‌شوند." />
      </div>
    </div>

    <div class="card">
      <h3 class="card-title">نمرات من <app-help-tip text="فهرست ارزیابی‌هایی که روی طرح‌درس‌ها و گزارش‌های شما ثبت شده، با درصد نمره و وضعیت هر کدام؛ ستون وضعیت یعنی ارزیاب چه حکمی داده — با رنگ/برچسب نوع کار (طرح درس یا گزارش) هم مشخص است. میانگین بالا نشانهٔ روند خوب تربیتی شماست." /></h3>
      <p class="hint" *ngIf="myTrend().length">
        میانگین کل نمرات من: <strong>{{ myAverage() | number: '1.0-1' }}٪</strong>
        روی {{ myTrend().length.toLocaleString('fa-IR') }} ارزیابی
      </p>
      <div class="alert alert-error" *ngIf="myError()">{{ myError() }}</div>
      <div class="empty" *ngIf="!myLoading() && myTrend().length === 0 && !myError()">
        هنوز ارزیابی ثبت نکرده‌اید.
      </div>
      <table *ngIf="myTrend().length">
        <thead>
          <tr>
            <th>هدف</th>
            <th>نمره</th>
            <th>وضعیت</th>
            <th>تاریخ</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let e of myTrend()">
            <td>
              {{ e.title }}
              <span class="badge" style="margin-right: 6px">{{ targetTypeLabel(e.targetType) }}</span>
            </td>
            <td>
              <ng-container *ngIf="e.percent !== null; else noScore">
                <strong>{{ e.percent | number: '1.0-0' }}٪</strong>
              </ng-container>
              <ng-template #noScore>—</ng-template>
            </td>
            <td>{{ statusLabel(e.status) }}</td>
            <td>{{ formatDate(e.evaluatedAt) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .hint {
      margin: 6px 0 0;
      font-size: 12px;
      color: var(--lp-muted);
    }
    .contact-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .contact-row {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      border: 1px solid var(--lp-border);
      border-radius: 10px;
      padding: 8px 12px;
    }
    .contact-info {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .contact-name {
      font-weight: 600;
    }
    .contact-role {
      font-size: 12px;
      color: var(--lp-muted);
    }
    .req {
      color: #c53030;
      font-size: 12px;
    }
  `
})
export class ProfileComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly push = inject(PushService);
  readonly roleLabel = roleLabelFn;

  // ===== نمرات من (my-trend) =====
  readonly myTrend = signal<EvaluationTrendPoint[]>([]);
  readonly myAverage = signal<number | null>(null);
  readonly myLoading = signal(true);
  readonly myError = signal<string | null>(null);

  targetTypeLabel(t: string): string {
    return t === 'lesson_plan' ? 'طرح درس' : t === 'report' ? 'گزارش' : t;
  }
  statusLabel(s: string): string {
    return statusLabelFn(s);
  }
  formatDate(iso: string): string {
    return formatDateFn(iso);
  }

  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);

  readonly branches = signal<Branch[]>([]);
  readonly secondBusy = signal(false);
  readonly secondInfo = signal<string | null>(null);
  readonly secondRoleText = signal<string | null>(null);
  readonly secondNeedsBranch = signal(false);
  secondRole = '';
  secondBranchId: number | null = null;
  secondReason = '';

  /** مسؤولین شعبهٔ کاربر جاری (بازخورد #۲۰ — «ارتباط با مسؤول شعبه»). */
  readonly branchManagers = signal<BranchManagerInfo[]>([]);
  readonly contactError = signal<string | null>(null);
  readonly copiedPhone = signal<string | null>(null);

  oldPassword = '';
  newPassword = '';

  /** حساب SSO (بدون رمز محلی) → فرم تغییر رمز معنایی ندارد (بازخورد #50). */
  readonly ssoOnlyAccount = computed(() => this.auth.user()?.hasLocalPassword === false);

  get secondRoleOptions(): string[] {
    const current = this.auth.user()?.role;
    return REQUESTABLE_ROLES.filter((r) => r !== current);
  }

  ngOnInit(): void {
    this.push.refresh();
    this.auth.getMyEvaluationTrend().subscribe({
      next: (r) => {
        this.myTrend.set(r.points ?? []);
        this.myAverage.set(r.average);
        this.myLoading.set(false);
      },
      error: () => {
        this.myLoading.set(false);
        this.myError.set('دریافت نمرات ناموفق بود.');
      }
    });
    this.auth.publicBranches().subscribe({
      next: (list) => this.branches.set(list as Branch[]),
      error: () => {}
    });
    const user = this.auth.user();
    this.secondRole = user?.secondRole ?? '';
    this.secondBranchId = user?.branchId ?? null;
    this.onSecondRoleChange();
    this.refreshSecondRoleText();
    this.loadBranchManagers();
  }

  loadBranchManagers(): void {
    const user = this.auth.user();
    if (!user?.branchId) return;
    this.auth.myBranchManagers().subscribe({
      next: (list) => this.branchManagers.set(list),
      error: (err) => this.contactError.set(err?.error?.message ?? 'دریافت مسئولین شعبه ناموفق بود.')
    });
  }

  copyPhone(phone: string): void {
    if (!phone) return;
    const done = () => {
      this.copiedPhone.set(phone);
      setTimeout(() => {
        if (this.copiedPhone() === phone) this.copiedPhone.set(null);
      }, 1500);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(phone).then(done).catch(() => this.fallbackCopy(phone, done));
    } else {
      this.fallbackCopy(phone, done);
    }
  }

  private fallbackCopy(text: string, done: () => void): void {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      // ignore
    }
    document.body.removeChild(ta);
    done();
  }

  onSecondRoleChange(): void {
    this.secondNeedsBranch.set(BRANCH_REQUIRED_ROLES.includes(this.secondRole));
  }

  requestSecond(): void {
    const user = this.auth.user();
    if (!user) return;
    if (this.secondNeedsBranch() && this.secondBranchId === null) {
      this.secondInfo.set('برای این نقش شعبه را انتخاب کنید.');
      return;
    }
    this.secondBusy.set(true);
    this.secondInfo.set(null);
    this.auth
      .requestSecondRole({ role: this.secondRole, branchId: this.secondBranchId, reason: this.secondReason || null })
      .subscribe({
        next: (res) => {
          this.secondBusy.set(false);
          this.secondReason = '';
          this.auth.refreshUser().subscribe({
            next: () => {
              this.refreshSecondRoleText();
              this.secondInfo.set(res.message);
            },
            error: () => {
              this.refreshSecondRoleText();
              this.secondInfo.set(res.message);
            }
          });
        },
        error: (err) => {
          this.secondBusy.set(false);
          this.secondInfo.set(err?.error?.message ?? 'خطا در ثبت درخواست نقش دوم');
        }
      });
  }

  private refreshSecondRoleText(): void {
    const user = this.auth.user();
    if (!user?.secondRole) {
      this.secondRoleText.set(null);
      return;
    }
    const label = roleLabelFn(user.secondRole);
    const status =
      user.secondRoleStatus === 'approved' ? 'تأییدشده' : user.secondRoleStatus === 'pending' ? 'در انتظار تأیید مدیر' : 'ردشده';
    this.secondRoleText.set(`${label} — ${status}`);
  }

  togglePush(): void {
    if (this.push.enabled()) {
      this.push.disable();
    } else {
      this.push.enable();
    }
  }

  change(): void {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    this.auth.changePassword({ oldPassword: this.oldPassword, newPassword: this.newPassword }).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.info.set(res.message);
        this.oldPassword = '';
        this.newPassword = '';
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(err?.error?.message ?? 'خطا در تغییر رمز');
      }
    });
  }
}
