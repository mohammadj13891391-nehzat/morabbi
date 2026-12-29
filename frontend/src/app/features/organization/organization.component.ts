import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/api.service';
import {
  AuthUserDto,
  Branch,
  CreateBranchPayload,
  CreateMaktabPayload,
  Maktab
} from '../../core/models/morabbi.models';
import { roleLabel as roleLabelFn } from '../../core/utils/labels';
import { normalizePhone } from '../../core/utils/phone';
import { HelpTipComponent } from '../../shared/help-tip.component';

interface MaktabForm {
  name: string;
  code: string;
  description: string;
  active: boolean;
}

interface BranchForm {
  name: string;
  code: string;
  address: string;
  phone: string;
  maktabId: number | null;
  isBoys: boolean;
}

@Component({
  selector: 'app-organization',
  imports: [CommonModule, FormsModule, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">مکتب‌ها و شعب</h1>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <div class="grid-2">
      <div class="card">
        <h3 class="card-title">مکتب‌ها</h3>
        <form (ngSubmit)="saveMaktab()" *ngIf="maktabEditing()">
          <div class="grid-2">
            <div class="field">
              <label>نام * <app-help-tip text="نام کامل مکتب را بنویسید؛ همین نام در فهرست شعب، گزارش‌ها و انتخابگرها نمایش داده می‌شود."></app-help-tip></label>
              <input name="mName" [(ngModel)]="maktabForm.name" required />
            </div>
            <div class="field">
              <label>کد * <app-help-tip text="کد یکتای مکتب (مثلاً «MKTB-01»)؛ برای شناسایی سریع و یکپارچگی با نهضت‌پلاس استفاده می‌شود، پس تکراری نباشد."></app-help-tip></label>
              <input name="mCode" [(ngModel)]="maktabForm.code" required />
            </div>
          </div>
          <div class="field">
            <label>توضیحات <app-help-tip text="در صورت نیاز توضیح کوتاهی درباره مکتب بنویسید؛ فقط برای یادآوری و نمایش در جزییات است و در عملکرد تاثیری ندارد."></app-help-tip></label>
            <input name="mDesc" [(ngModel)]="maktabForm.description" />
          </div>
          <div class="field" style="display: flex; align-items: center; gap: 8px">
            <input name="mActive" type="checkbox" [(ngModel)]="maktabForm.active" style="width: auto" />
            <label style="margin: 0">فعال <app-help-tip text="تیک را بردارید اگر مکتب از چرخه خارج شده؛ مکتب‌های غیرفعال در فهرست با نشان قرمز «غیرفعال» دیده می‌شوند و برای کارهای جدید پیشنهاد نمی‌شوند."></app-help-tip></label>
          </div>
          <div style="display: flex; gap: 8px">
            <button class="btn btn-sm" [disabled]="busy()">ذخیره</button>
            <app-help-tip text="فرم را ذخیره می‌کند؛ اگر در حال افزودن باشید مکتب جدید ساخته و اگر در حال ویرایش باشید تغییرات همان مکتب روی سرور ثبت می‌شود." />
            <button type="button" class="btn btn-secondary btn-sm" (click)="cancelMaktab()">انصراف</button>
            <app-help-tip text="بدون ذخیره از فرم بیرون می‌آیید؛ تغییرات نیمه‌کاره پاک می‌شود و فهرست مکتب‌ها دست‌نخورده می‌ماند." />
          </div>
        </form>
        <button class="btn btn-secondary btn-sm" (click)="startMaktab()" *ngIf="!maktabEditing()">+ مکتب جدید</button>
        <app-help-tip *ngIf="!maktabEditing()" text="فرم افزودن مکتب را باز می‌کند؛ مکتب مجموعهٔ بالادست شعب است و هر مکتب می‌تواند چند شعبه داشته باشد." />

        <table class="lp-table" style="margin-top: 14px">
          <thead>
            <tr>
              <th>نام</th>
              <th>کد</th>
              <th>وضعیت <app-help-tip text="«فعال» سبز یعنی مکتب در دسترس انتخاب است؛ «غیرفعال» قرمز یعنی از چرخه خارج شده — با تیک «فعال» در فرم ویرایش می‌توانید عوضش کنید."></app-help-tip></th>
              <th><app-help-tip text="برای هر مکتب دو دکمه هست: «ویرایش» فرم را با اطلاعات همان مکتب باز می‌کند؛ «حذف» پس از تأیید شما، مکتب را برای همیشه حذف می‌کند — اگر شعبه‌ای به آن وصل باشد ممکن است خطا بگیرید."></app-help-tip></th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let m of maktabs()">
              <td>{{ m.name }}</td>
              <td>{{ m.code }}</td>
              <td>
                <span class="badge" [class]="m.active ? 'badge-approved' : 'badge-returned'">{{
                  m.active ? 'فعال' : 'غیرفعال'
                }}</span>
              </td>
              <td>
                <button class="btn btn-secondary btn-sm" (click)="startMaktab(m)">ویرایش</button>
                <button class="btn btn-danger btn-sm" (click)="deleteMaktab(m.id)">حذف</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="card">
        <h3 class="card-title">شعب</h3>
        <form (ngSubmit)="saveBranch()" *ngIf="branchEditing()">
          <div class="grid-2">
            <div class="field">
              <label>نام * <app-help-tip text="نام شعبه را بنویسید؛ این نام در دامنهٔ دسترسی مدیر شعبه، گزارش‌ها و فهرست‌ها دیده می‌شود."></app-help-tip></label>
              <input name="bName" [(ngModel)]="branchForm.name" required />
            </div>
            <div class="field">
              <label>کد * <app-help-tip text="کد یکتای شعبه (مثلاً «QOM-01»)؛ برای شناسایی سریع و یکپارچگی با نهضت‌پلاس استفاده می‌شود، پس تکراری وارد نکنید."></app-help-tip></label>
              <input name="bCode" [(ngModel)]="branchForm.code" required />
            </div>
          </div>
          <div class="grid-2">
            <div class="field">
              <label>آدرس <app-help-tip text="نشانی فیزیکی شعبه را کامل بنویسید؛ فقط برای نمایش و مراجعۀ بعدی است و در دسترسی‌ها تاثیری ندارد."></app-help-tip></label>
              <input name="bAddress" [(ngModel)]="branchForm.address" />
            </div>
            <div class="field">
              <label>تلفن <app-help-tip text="شماره تماس شعبه را با پیش‌شماره وارد کنید؛ هنگام خروج از این فیلد، اعداد فارسی و فرمت‌های نامنظم به‌صورت خودکار یکدست می‌شوند."></app-help-tip></label>
              <input name="bPhone" [(ngModel)]="branchForm.phone" dir="ltr" (blur)="normalizeBranchPhone()" />
            </div>
          </div>
          <div class="grid-2">
            <div class="field">
              <label>مکتب <app-help-tip text="مکتبِ بالادست این شعبه را انتخاب کنید؛ با «—» شعبه بدون مکتب (مستقل) می‌ماند ولی برای ساختار سازمانی وصل‌کردنش پیشنهاد می‌شود."></app-help-tip></label>
              <select name="bMaktab" [(ngModel)]="branchForm.maktabId">
                <option [ngValue]="null">—</option>
                <option *ngFor="let m of maktabs()" [ngValue]="m.id">{{ m.name }}</option>
              </select>
            </div>
            <div class="field">
              <label>جنسیت <app-help-tip text="جنسیت مخاطب شعبه را مشخص کنید (پسرانه/دخترانه)؛ در گزارش‌ها و فیلترها برای تفکیک حلقه‌ها به کار می‌آید."></app-help-tip></label>
              <select name="bBoys" [(ngModel)]="branchForm.isBoys">
                <option [ngValue]="true">پسرانه</option>
                <option [ngValue]="false">دخترانه</option>
              </select>
            </div>
          </div>
          <div style="display: flex; gap: 8px">
            <button class="btn btn-sm" [disabled]="busy()">ذخیره</button>
            <app-help-tip text="شعبه را روی سرور ذخیره می‌کند (جدید یا ویرایش‌شده) و فرم بسته می‌شود؛ اگر نام/کد لازم را خالی گذاشته‌اید ذخیره نمی‌شود." />
            <button type="button" class="btn btn-secondary btn-sm" (click)="cancelBranch()">انصراف</button>
            <app-help-tip text="فرم را بدون ذخیره می‌بندد؛ فهرست شعب دست‌نخورده می‌ماند." />
          </div>
        </form>
        <button class="btn btn-secondary btn-sm" (click)="startBranch()" *ngIf="!branchEditing()">+ شعبه جدید</button>
        <app-help-tip *ngIf="!branchEditing()" text="فرم افزودن شعبه را باز می‌کند؛ شعبه واحد اجرایی سامانه است و مربیان و متربی‌ها زیرمجموعهٔ آن قرار می‌گیرند." />

        <table class="lp-table" style="margin-top: 14px">
          <thead>
            <tr>
              <th>نام</th>
              <th>کد</th>
              <th>مکتب</th>
              <th>جنسیت</th>
              <th><app-help-tip text="برای هر شعبه دو دکمه هست: «ویرایش» فرم را با همان شعبه باز می‌کند؛ «حذف» پس از تأیید، شعبه را برای همیشه حذف می‌کند — پیش از حذف، کاربران و حلقه‌های وابسته به آن را منتقل یا تکلیف کنید."></app-help-tip></th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let b of branches()">
              <td>{{ b.name }}</td>
              <td>{{ b.code }}</td>
              <td>{{ b.maktab?.name ?? '—' }}</td>
              <td>{{ b.isBoys ? 'پسرانه' : 'دخترانه' }}</td>
              <td>
                <button class="btn btn-secondary btn-sm" (click)="startBranch(b)">ویرایش</button>
                <button class="btn btn-danger btn-sm" (click)="deleteBranch(b.id)">حذف</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="card" style="margin-top: 16px">
      <h3 class="card-title">مربیان و حلقهٔ تربیتی <app-help-tip text="با کشوی ستون آخر، برای هر مربی حلقهٔ تربیتی (مبانی/تأسیس/تعالی) را انتخاب کنید؛ انتخاب بلافاصله ذخیره می‌شود و همان کتاب‌ها در فرم طرح‌درس او نمایش داده می‌شود. «— بدون حلقه —» یعنی هنوز مشخص نشده و کتابی پیشنهاد نمی‌شود."></app-help-tip></h3>
      <small style="color: var(--lp-muted); display: block; margin-bottom: 10px">
        حلقهٔ تربیتی تعیین می‌کند کدام کتاب‌های آموزشی در فرم طرح‌درس به مربی نمایش داده می‌شود.
      </small>
      <table class="lp-table">
        <thead>
          <tr>
            <th>نام</th>
            <th>تلفن</th>
            <th>نقش</th>
            <th>حلقهٔ تربیتی</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let u of users()">
            <td>{{ u.name }}</td>
            <td dir="ltr">{{ u.phone }}</td>
            <td>{{ roleLabel(u.role) }}</td>
            <td>
              <select style="width: 160px" [ngModel]="u.trainingLoop ?? ''" (ngModelChange)="setLoop(u, $event)">
                <option value="">— بدون حلقه —</option>
                <option value="مبانی">مبانی</option>
                <option value="تأسیس">تأسیس</option>
                <option value="تعالی">تعالی</option>
              </select>
            </td>
          </tr>
          <tr *ngIf="users().length === 0">
            <td colspan="4" class="empty">مربی یافت نشد.</td>
          </tr>
        </tbody>
      </table>
    </div>
  `
})
export class OrganizationComponent implements OnInit {
  private readonly auth = inject(AuthService);

  readonly roleLabel = roleLabelFn;
  readonly maktabs = signal<Maktab[]>([]);
  readonly branches = signal<Branch[]>([]);
  readonly users = signal<AuthUserDto[]>([]);
  readonly maktabEditing = signal(false);
  readonly branchEditing = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);

  maktabForm: MaktabForm = { name: '', code: '', description: '', active: true };
  branchForm: BranchForm = { name: '', code: '', address: '', phone: '', maktabId: null, isBoys: true };
  private maktabEditId: number | null = null;
  private branchEditId: number | null = null;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.auth.getMaktabs().subscribe({
      next: (m) => this.maktabs.set(m),
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت مکتب‌ها')
    });
    this.auth.getBranches().subscribe({
      next: (b) => this.branches.set(b),
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت شعب')
    });
    this.auth.getUsers().subscribe({
      next: (u) => this.users.set(u),
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت مربیان')
    });
  }

  setLoop(user: AuthUserDto, loop: string): void {
    if (!loop) return;
    this.auth.setUserLoop(user.id, loop).subscribe({
      next: () => {
        this.info.set(`حلقهٔ ${user.name} به «${loop}» تغییر کرد.`);
        this.users.update((list) => list.map((x) => (x.id === user.id ? { ...x, trainingLoop: loop } : x)));
      },
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در تغییر حلقهٔ تربیتی')
    });
  }

  startMaktab(m?: Maktab): void {
    this.maktabEditId = m?.id ?? null;
    this.maktabForm = m
      ? { name: m.name, code: m.code, description: m.description ?? '', active: m.active }
      : { name: '', code: '', description: '', active: true };
    this.branchEditing.set(false);
    this.maktabEditing.set(true);
  }

  cancelMaktab(): void {
    this.maktabEditId = null;
    this.maktabEditing.set(false);
  }

  saveMaktab(): void {
    const payload: CreateMaktabPayload = {
      name: this.maktabForm.name.trim(),
      code: this.maktabForm.code.trim(),
      description: this.maktabForm.description || null,
      active: this.maktabForm.active
    };
    this.busy.set(true);
    this.error.set(null);
    const obs = this.maktabEditId
      ? this.auth.updateMaktab(this.maktabEditId, payload)
      : this.auth.createMaktab(payload);
    obs.subscribe({
      next: () => {
        this.busy.set(false);
        this.info.set('مکتب ذخیره شد.');
        this.cancelMaktab();
        this.load();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(err?.error?.message ?? 'خطا در ذخیره مکتب');
      }
    });
  }

  deleteMaktab(id: number): void {
    if (!confirm('این مکتب حذف شود؟')) return;
    this.auth.deleteMaktab(id).subscribe({
      next: () => {
        this.info.set('مکتب حذف شد.');
        this.load();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در حذف مکتب')
    });
  }

  startBranch(b?: Branch): void {
    this.branchEditId = b?.id ?? null;
    this.branchForm = b
      ? {
          name: b.name,
          code: b.code,
          address: b.address ?? '',
          phone: b.phone ?? '',
          maktabId: b.maktabId,
          isBoys: b.isBoys
        }
      : { name: '', code: '', address: '', phone: '', maktabId: null, isBoys: true };
    this.maktabEditing.set(false);
    this.branchEditing.set(true);
  }

  cancelBranch(): void {
    this.branchEditId = null;
    this.branchEditing.set(false);
  }

  /** یکدست‌سازی تلفن شعبه هنگام ترک فیلد (بازخورد #34). */
  normalizeBranchPhone(): void {
    this.branchForm.phone = normalizePhone(this.branchForm.phone);
  }

  saveBranch(): void {
    const payload: CreateBranchPayload = {
      name: this.branchForm.name.trim(),
      code: this.branchForm.code.trim(),
      address: this.branchForm.address || null,
      phone: normalizePhone(this.branchForm.phone) || null,
      maktabId: this.branchForm.maktabId,
      isBoys: this.branchForm.isBoys
    };
    this.busy.set(true);
    this.error.set(null);
    const obs = this.branchEditId
      ? this.auth.updateBranch(this.branchEditId, payload)
      : this.auth.createBranch(payload);
    obs.subscribe({
      next: () => {
        this.busy.set(false);
        this.info.set('شعبه ذخیره شد.');
        this.cancelBranch();
        this.load();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(err?.error?.message ?? 'خطا در ذخیره شعبه');
      }
    });
  }

  deleteBranch(id: number): void {
    if (!confirm('این شعبه حذف شود؟')) return;
    this.auth.deleteBranch(id).subscribe({
      next: () => {
        this.info.set('شعبه حذف شد.');
        this.load();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در حذف شعبه')
    });
  }
}
