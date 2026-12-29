import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { Branch, Maktab, UpdateUserPayload, UserListItem, UserListResult, UserRoleItem } from '../../core/models/morabbi.models';
import { ALL_ROLES, BRANCH_ADMIN_ROLES, BRANCH_REQUIRED_ROLES, GLOBAL_SCOPE_ROLES, roleLabel as roleLabelFn } from '../../core/utils/labels';
import { HelpTipComponent } from '../../shared/help-tip.component';

const LOOPS = ['مبانی', 'تأسیس', 'تعالی'];
const SECOND_ROLE_STATUS = [
  { value: 'approved', label: 'تأییدشده' },
  { value: 'pending', label: 'در انتظار تأیید' },
  { value: 'rejected', label: 'ردشده' }
];

interface EditForm {
  name: string;
  role: string;
  secondRole: string;
  secondRoleStatus: string;
  branchId: number | null;
  /** شعبه‌های اضافی (فقط مدیران شعبه — شعبهٔ اصلی جداگانه انتخاب می‌شود). */
  extraBranchIds: number[];
  /** جنسیت: male | female | '' = بدون ثبت. */
  gender: string;
  maktabId: number | null;
  trainingLoop: string;
  approvalStatus: string;
  active: boolean;
}

@Component({
  selector: 'app-users-admin',
  imports: [CommonModule, FormsModule, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">مدیریت کاربران</h1>
      <p class="page-sub">نقش‌ها، شعبه‌ها و دسترسی افراد را اینجا تعیین تکلیف کنید.</p>
      <app-help-tip text="این صفحه فهرست همهٔ کاربران سامانه است. چهار کارت پایینش میان‌بر هستند: «در انتظار تأیید حساب» و «بدون شعبه» با یک کلیک همان فیلتر را روی فهرست اعمال می‌کنند، کارت «غیرفعال» فیلتر وضعیت را پاک و همه را نشان می‌دهد، و «نقش دوم در انتظار» شما را به صفحۀ بررسی درخواست‌های نقش می‌برد." />
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <div class="stats">
      <button class="stat" type="button" (click)="filterByApproval('pending')">
        <span class="stat-num">{{ stats().pendingCount }}</span>
        <span class="stat-cap">در انتظار تأیید حساب</span>
      </button>
      <button class="stat" type="button" (click)="showMissingBranch()">
        <span class="stat-num">{{ stats().missingBranchCount }}</span>
        <span class="stat-cap">بدون شعبه</span>
      </button>
      <button class="stat" type="button" (click)="filterByApproval('')">
        <span class="stat-num">{{ stats().inactiveCount }}</span>
        <span class="stat-cap">غیرفعال</span>
      </button>
      <button class="stat" type="button" (click)="goApprovals()">
        <span class="stat-num">{{ stats().pendingSecondRoleCount }}</span>
        <span class="stat-cap">نقش دوم در انتظار</span>
      </button>
    </div>

    <div class="card">
      <div class="filters">
        <div class="field">
          <label>جستجو <app-help-tip text="نام، شمارهٔ تلفن یا کد ملی را اینجا بنویسید؛ فهرست همان لحظه فیلتر و به صفحۀ اول برمی‌گردد." /></label>
          <input name="q" [(ngModel)]="q" (ngModelChange)="applySearch()" placeholder="نام، تلفن یا کد ملی" />
        </div>
        <div class="field">
          <label>نقش <app-help-tip text="فقط کاربران دارای این نقش نمایش داده می‌شوند؛ برای بازگشت به حالت همه دوباره «همه» را انتخاب کنید. معنی هر نقش در راهنمای ستون «نقش» جدول آمده است." /></label>
          <select name="role" [(ngModel)]="roleFilter" (ngModelChange)="load()">
            <option value="">همه</option>
            <option *ngFor="let r of allRoles" [value]="r">{{ roleLabel(r) }}</option>
          </select>
        </div>
        <div class="field">
          <label>شعبه <app-help-tip text="فقط کاربرانِ شعبهٔ انتخابی نشان داده می‌شوند؛ «همه» یعنی بدون محدودیت شعبه‌ای." /></label>
          <select name="branch" [(ngModel)]="branchFilter" (ngModelChange)="load()">
            <option [ngValue]="null">همه</option>
            <option *ngFor="let b of branches()" [ngValue]="b.id">{{ b.name }}</option>
          </select>
        </div>
        <div class="field">
          <label>وضعیت حساب <app-help-tip text="وضعیت تأیید ثبت‌نام را فیلتر می‌کند: «در انتظار» یعنی هنوز تأیید نشده، «تأییدشده» یعنی حساب رسمی است، «ردشده» یعنی درخواستش رد شده است." /></label>
          <select name="status" [(ngModel)]="statusFilter" (ngModelChange)="load()">
            <option value="">همه</option>
            <option value="pending">در انتظار</option>
            <option value="approved">تأییدشده</option>
            <option value="rejected">ردشده</option>
          </select>
        </div>
        <label class="check">
          <input type="checkbox" [(ngModel)]="onlyMissingBranch" (ngModelChange)="load()" />
          فقط بدون شعبه
          <app-help-tip text="با تیک زدن، فقط کاربرانی نمایش داده می‌شوند که نقششان به شعبه نیاز دارد اما هنوز هیچ شعبه‌ای برایشان تعیین نشده؛ برای تکلیف سریع شعبه‌ها خیلی به‌درد می‌خورد." />
        </label>
        <label class="check">
          <input type="checkbox" [ngModel]="includeInactive" (ngModelChange)="toggleInactive($event)" />
          نمایش غیرفعال‌ها
          <app-help-tip text="با تیک، کاربرانی که حسابشان غیرفعال شده هم در فهرست می‌مانند؛ اگر بردارید فقط حساب‌های فعال نمایش داده می‌شوند." />
        </label>
      </div>

      <div class="empty" *ngIf="loading()">در حال بارگذاری…</div>
      <div class="empty" *ngIf="!loading() && rows().length === 0">کاربری با این فیلترها یافت نشد.</div>

      <table class="lp-table" *ngIf="rows().length > 0">
        <thead>
          <tr>
            <th>نام</th>
            <th>تلفن</th>
            <th>نقش <app-help-tip text="معنی نقش‌ها: «مدیر سامانه (admin)» دسترسی کامل فنی و مدیریتی به کل سامانه دارد؛ «مدیر (manager)» نظارت سراسری تربیتی دارد و نقش‌ها را تأیید/عزل می‌کند؛ «مدیر شعبه (branch_manager)» مسئول یک یا چند شعبه و کاربران همان شعبه‌هاست؛ «ارزیاب (evaluator)» گزارش‌ها و طرح‌های شعبه‌ها را بررسی و امتیاز می‌دهد؛ «مربی (coach)» حلقۀ تربیتی را هدایت می‌کند و طرح‌درس و گزارش ثبت می‌کند؛ «متربی (trainee)» فراگیرِ حلقه‌هاست که تکالیف و ارزیابی‌ها برایش ثبت می‌شود. چیپ سبز=نقش اصلی، نارنجی=در انتظار تأیید، قرمز خط‌خورده=ردشده." /></th>
            <th>شعبه</th>
            <th>حلقه</th>
            <th>وضعیت</th>
            <th>دسترسی</th>
            <th><app-help-tip text="دکمه‌های هر ردیف: «ویرایش» کارت ویرایش را پایین همین صفحه باز می‌کند؛ «فعال/غیرفعال» ورود فرد به سامانه را می‌بندد یا باز می‌کند و سوابقش دست‌نخورده می‌ماند؛ «حذف» کاربر را کامل پاک می‌کند و اگر سابقه (گزارش، طرح‌درس، ارزیابی) داشته باشد انجام نمی‌شود. رنگ بج‌ها: سبز=تأییدشده/فعال، نارنجی=در انتظار، قرمز=ردشده یا غیرفعال. اگر به‌جای دکمه‌ها نوشته «فقط نمایش»، نقش شما اجازهٔ تغییر کاربری را ندارد." /></th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let u of rows(); trackBy: trackUser">
            <td>
              <strong>{{ u.displayName || u.name }}</strong>
              <div class="note" *ngIf="u.nationalId">کد ملی {{ u.nationalId }}</div>
            </td>
            <td dir="ltr">{{ u.phone }}</td>
            <td>
              <div class="role-cell">
                <span class="role-chip role-primary">{{ roleLabel(u.role) }}</span>
                <span class="role-chip" *ngFor="let it of extraRoles(u)" [class]="roleChipClass(it)">
                  {{ roleLabel(it.role) }}
                  <em *ngIf="it.status !== 'approved'">({{ roleStatusLabel(it.status) }})</em>
                </span>
              </div>
            </td>
            <td>
              <span *ngIf="u.branchName || u.branchId">{{ u.branchName || '#' + u.branchId }}</span>
              <span class="note" *ngIf="extraBranchNames(u).length">+ {{ extraBranchNames(u).join('، ') }}</span>
              <span class="warn" *ngIf="!u.branchId && needsBranch(u.role)">بدون شعبه</span>
            </td>
            <td>{{ u.trainingLoop || '—' }}</td>
            <td>
              <span class="badge" [class]="approvalClass(u.approvalStatus)">{{ approvalLabel(u.approvalStatus) }}</span>
            </td>
            <td>
              <span class="badge" [class]="u.active ? 'badge-approved' : 'badge-returned'">
                {{ u.active ? 'فعال' : 'غیرفعال' }}
              </span>
            </td>
            <td class="actions">
              <ng-container *ngIf="canManage; else viewOnly">
                <button class="btn btn-secondary btn-sm" (click)="openEdit(u)">ویرایش</button>
                <button class="btn btn-sm" [disabled]="busyId() === u.id" (click)="toggleActive(u)">
                  {{ u.active ? 'غیرفعال' : 'فعال' }}
                </button>
                <button class="btn btn-danger btn-sm" [disabled]="busyId() === u.id" (click)="remove(u)">حذف</button>
              </ng-container>
              <ng-template #viewOnly>
                <span class="note">فقط نمایش (تغییر با مدیر سامانه)</span>
              </ng-template>
            </td>
          </tr>
        </tbody>
      </table>

      <div class="pager" *ngIf="total() > pageSize">
        <button class="btn btn-secondary btn-sm" [disabled]="page() === 1" (click)="goPage(page() - 1)">قبلی</button>
        <app-help-tip text="به صفحۀ قبل از فهرست می‌رود؛ اگر صفحهٔ اول باشید غیرفعال است." />
        <span class="pager-info">
          صفحۀ {{ page() }} از {{ pageCount() }} — مجموع {{ total() }} نفر
        </span>
        <button class="btn btn-secondary btn-sm" [disabled]="page() >= pageCount()" (click)="goPage(page() + 1)">بعدی</button>
        <app-help-tip text="فهرست صفحه‌بندی‌شده است (هر صفحه ۲۵ نفر)؛ «قبلی» و «بعدی» فقط بین صفحه‌ها جابه‌جایتان می‌کنند و هیچ داده‌ای را تغییر نمی‌دهند." />
      </div>
    </div>

    <div class="card edit-card" *ngIf="editing()">
      <h3 class="card-title">ویرایش «{{ editing()?.name }}»</h3>
      <div class="alert alert-error" *ngIf="editError()">{{ editError() }}</div>

      <div class="grid-2">
        <div class="field">
          <label>نام و نام خانوادگی <app-help-tip text="نام کامل کاربر را همین‌جا اصلاح کنید؛ همان چیزی که در فهرست کاربران و سراسر سامانه نمایش داده می‌شود." /></label>
          <input name="eName" [(ngModel)]="form.name" />
        </div>
        <div class="field">
          <label>نقش اصلی <app-help-tip text="نقشی که فرد با آن وارد سامانه می‌شود و سطح دسترسی‌اش را تعیین می‌کند (معنی نقش‌ها در راهنمای ستون «نقش» جدول). اگر نقش سراسری مثل مدیر سامانه انتخاب کنید، فیلد شعبه حذف و شعبه‌های کاربر پاک می‌شود؛ نقش‌هایی مثل مربی یا مدیر شعبه به انتخاب شعبه نیاز دارند (علامت «ضروری» می‌بینید)." /></label>
          <select name="eRole" [(ngModel)]="form.role" (ngModelChange)="onFormRoleChange(); onFormRoleChangeClearExtras()">
            <option *ngFor="let r of allRoles" [value]="r">{{ roleLabel(r) }}</option>
          </select>
        </div>
        <div class="field" *ngIf="!isGlobalFormRole()">
          <label>شعبه <span class="req" *ngIf="formNeedsBranch()"> (ضروری)</span><app-help-tip text="شعبه‌ای که این کاربر به آن متصل است؛ برای نقش‌های دارای علامت «(ضروری)» انتخابش اجباری است و بدون آن ذخیره نمی‌شود. «— بدون شعبه —» یعنی کاربر دسترسی شعبوی ندارد." /></label>
          <select name="eBranch" [(ngModel)]="form.branchId" (ngModelChange)="onFormBranchChange()">
            <option [ngValue]="null">— بدون شعبه —</option>
            <option *ngFor="let b of branches()" [ngValue]="b.id">{{ b.name }}</option>
          </select>
        </div>
        <div class="field">
          <label>جنسیت <app-help-tip text="اختیاری است؛ برای تفکیک آماری و حلقه‌های خواهران/برادران به کار می‌آید. «— انتخاب نشده —» یعنی هنوز ثبت نشده است." /></label>
          <select name="eGender" [(ngModel)]="form.gender">
            <option value="">— انتخاب نشده —</option>
            <option value="male">مرد</option>
            <option value="female">زن</option>
          </select>
        </div>
        <div class="field">
          <label>مکتب <app-help-tip text="مکتب تربیتی مرتبط با کاربر را انتخاب کنید؛ در گزارش‌ها و تفکیک داده‌ها استفاده می‌شود. اگر لازم نیست روی «— انتخاب —» باقی بگذارید." /></label>
          <select name="eMaktab" [(ngModel)]="form.maktabId">
            <option [ngValue]="null">— انتخاب —</option>
            <option *ngFor="let m of maktabs()" [ngValue]="m.id">{{ m.name }}</option>
          </select>
        </div>
        <div class="field">
          <label>حلقۀ تربیتی <app-help-tip text="سطح حلقۀ تربیتی کاربر را مشخص می‌کند: مبانی، تأسیس یا تعالی؛ «— بدون حلقه —» یعنی هنوز تعیین نشده است." /></label>
          <select name="eLoop" [(ngModel)]="form.trainingLoop">
            <option value="">— بدون حلقه —</option>
            <option *ngFor="let l of loops" [value]="l">{{ l }}</option>
          </select>
        </div>
        <div class="field">
          <label>وضعیت حساب <app-help-tip text="وضعیت تأیید حساب را همین‌جا تعیین کنید: «تأییدشده» یعنی حساب رسمی و قابل‌استفاده، «در انتظار تأیید» برای بررسی بعدی، «ردشده» یعنی درخواست کاربر رد شده است." /></label>
          <select name="eStatus" [(ngModel)]="form.approvalStatus">
            <option value="pending">در انتظار تأیید</option>
            <option value="approved">تأییدشده</option>
            <option value="rejected">ردشده</option>
          </select>
        </div>
        <div class="field">
          <label>نقش دوم (با تأیید مدیر) <app-help-tip text="اگر می‌خواهید کاربر علاوه بر نقش اصلی، نقش دوم هم داشته باشد، اینجا انتخابش کنید؛ نقش دوم پس از تأیید مدیر فعال می‌شود. «— بدون نقش دوم —» یعنی حذف نقش تکمیلی." /></label>
          <select name="eSecond" [(ngModel)]="form.secondRole">
            <option value="">— بدون نقش دوم —</option>
            <option *ngFor="let r of allRoles" [value]="r">{{ roleLabel(r) }}</option>
          </select>
        </div>
        <div class="field" *ngIf="form.secondRole">
          <label>وضعیت نقش دوم <app-help-tip text="وضعیت درخواست نقش دوم: «تأییدشده» یعنی همین حالا در اختیار کاربر است، «در انتظار تأیید» یعنی منتظر تصمیم مدیر، «ردشده» یعنی لغو شده است." /></label>
          <select name="eSecondStatus" [(ngModel)]="form.secondRoleStatus">
            <option *ngFor="let s of secondRoleStatuses" [value]="s.value">{{ s.label }}</option>
          </select>
        </div>
      </div>

      <!-- شعبه‌های اضافی (فقط مدیران شعبه) -->
      <div class="extra-branches" *ngIf="branchAdminRoles.includes(form.role)">
        <span class="extra-title">شعبه‌های اضافی (مدیران شعبه می‌توانند همزمان مسئول چند شعبه باشند)</span>
        <app-help-tip text="با تیک زدن هر شعبه، آن شعبه هم به دسترسی این مدیر شعبه اضافه می‌شود؛ شعبهٔ اصلی را همان کادر بالایی «شعبه» انتخاب کنید، پس تکراری تیک نزنید." />
        <div class="branch-checks">
          <label class="check" *ngFor="let b of extraBranchOptions()">
            <input type="checkbox" [checked]="form.extraBranchIds.includes(b.id)" (change)="toggleExtraBranch(b.id)" />
            {{ b.name }}
          </label>
          <span class="note" *ngIf="extraBranchOptions().length === 0">شعبهٔ دیگری در سامانه نیست.</span>
        </div>
      </div>

      <!-- نقش‌های چندگانه (فقط مدیران) -->
      <div class="roles-box" *ngIf="canManage && editing()">
        <h4 class="roles-title">نقش‌های «{{ editing()?.name }}»</h4>
        <app-help-tip text="اینجا نقش‌های چندگانۀ کاربر را مدیریت کنید: چیپ سبز = نقش اصلی، بقیه چیپ‌ها نقش‌های تکمیلی‌اند و رنگشان وضعیت را نشان می‌دهد (نارنجی = در انتظار تأیید، قرمز خط‌خورده = ردشده). دکمۀ «×» روی هر نقشِ تأییدشده، همان نقش را با پیام تأیید از کاربر عزل می‌کند." />
        <div class="role-chips">
          <span class="role-chip role-primary">{{ roleLabel(editing()!.role) }} (اصلی)</span>
          <span class="role-chip" *ngFor="let it of extraRoles(editing()!)" [class]="roleChipClass(it)">
            {{ roleLabel(it.role) }}
            <em *ngIf="it.status !== 'approved'">({{ roleStatusLabel(it.status) }})</em>
            <button type="button" class="role-revoke" *ngIf="it.status === 'approved'"
                    [disabled]="busyId() === editing()!.id"
                    (click)="revokeRole(editing()!, it.role)" title="عزل این نقش">×</button>
          </span>
        </div>
        <div class="role-add">
          <select name="grantRole" [(ngModel)]="grantRole">
            <option value="">— نقش جدید برای افزودن —</option>
            <option *ngFor="let r of grantableRoles(editing()!)" [value]="r">{{ roleLabel(r) }}</option>
          </select>
          <button class="btn btn-sm" [disabled]="!grantRole || busyId() === editing()!.id"
                  (click)="grantRoleAction(editing()!)">افزودن نقش</button>
          <app-help-tip text="اول نقش دلخواه را از کشویی کنار انتخاب کنید، سپس این دکمه آن را فوراً به‌عنوان نقش تکمیلی به کاربر اعطا می‌کند (منتظر «ذخیرۀ تغییرات» نمانید) و پیامش را بالای صفحه می‌بینید." />
        </div>
        <div class="role-requested">
          <label>نقش درخواستی ثبت‌نام:
            <app-help-tip text="این نقش همان چیزی است که فرد موقع ثبت‌نام درخواست داده؛ با کشویی پایینش می‌توانید عوضش کنید یا کاملاً حذفش کنید." />
            <strong *ngIf="editing()?.requestedRole">{{ roleLabel(editing()!.requestedRole) }}</strong>
            <span class="note" *ngIf="!editing()?.requestedRole">— تعیین‌نشده —</span>
          </label>
          <div class="role-requested-actions">
            <select name="reqRole" [(ngModel)]="requestedRoleEdit" (ngModelChange)="onRequestedRoleChange()">
              <option value="">— حذف نقش درخواستی —</option>
              <option *ngFor="let r of allRoles" [value]="r">{{ roleLabel(r) }}</option>
            </select>
            <app-help-tip text="با انتخاب یک نقش، نقش درخواستیِ کاربر همان لحظه روی سرور ذخیره می‌شود؛ گزینهٔ «— حذف نقش درخواستی —» هم فوراً پاکش می‌کند." />
          </div>
        </div>
      </div>

      <label class="check">
        <input type="checkbox" [(ngModel)]="form.active" />
        حساب فعال باشد (با غیرفعال کردن، فرد وارد سامانه نمی‌شود اما سوابقش می‌ماند)
        <app-help-tip text="تیک خوری یعنی دسترسی باز؛ برداشتن تیک فرد را از ورود به سامانه بازمی‌دارد بدون آنکه سوابقش پاک شود. اثرش با «ذخیرۀ تغییرات» اعمال می‌شود." />
      </label>

      <div class="edit-actions">
        <button class="btn" [disabled]="saving()" (click)="saveEdit()">ذخیرۀ تغییرات</button>
        <app-help-tip text="همۀ کادرهای همین کارت (نام، نقش، شعبه، حلقه، وضعیت و…) را روی سرور ذخیره می‌کند؛ سپس کارت بسته و فهرست تازه می‌شود. اگر نقش به شعبه نیاز داشته باشد و انتخاب نکرده باشید، پیام خطا می‌گیرید." />
        <button class="btn btn-secondary" (click)="cancelEdit()">انصراف</button>
        <app-help-tip text="بدون هیچ ذخیره‌ای کارت ویرایش بسته می‌شود و هیچ تغییری روی سرور اعمال نمی‌شود؛ نگران نباشید." />
      </div>
    </div>
  `,
  styles: `
    .page-sub {
      margin: 4px 0 0;
      font-size: 13px;
      color: var(--lp-muted);
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 10px;
      margin-bottom: 14px;
    }
    .stat {
      background: var(--lp-surface);
      border: 1px solid var(--lp-border);
      border-radius: 12px;
      padding: 12px;
      text-align: right;
      cursor: pointer;
      font: inherit;
    }
    .stat-num {
      display: block;
      font-size: 22px;
      font-weight: 700;
      color: var(--lp-primary, #2f855a);
    }
    .stat-cap {
      font-size: 12px;
      color: var(--lp-muted);
    }
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: flex-end;
      margin-bottom: 12px;
    }
    .filters .field {
      min-width: 160px;
      margin: 0;
    }
    .check {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      margin-bottom: 6px;
    }
    .check input {
      width: auto;
    }
    .note {
      font-size: 11px;
      color: var(--lp-muted);
    }
    .chip {
      display: inline-block;
      background: var(--lp-info-bg);
      color: var(--lp-info);
      border-radius: 10px;
      padding: 1px 7px;
      font-size: 11px;
    }
    .role-cell {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .role-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: var(--lp-info-bg);
      color: var(--lp-info);
      border-radius: 10px;
      padding: 2px 8px;
      font-size: 11px;
    }
    .role-chip em {
      font-style: normal;
      opacity: .7;
    }
    .role-chip.role-primary {
      background: #e6f4ea;
      color: #2f855a;
      font-weight: 600;
    }
    .role-chip.role-pending {
      background: #fff7e6;
      color: #b45309;
    }
    .role-chip.role-rejected {
      background: #fde8e8;
      color: #c53030;
      text-decoration: line-through;
    }
    .role-revoke {
      border: 0;
      background: transparent;
      cursor: pointer;
      font-size: 13px;
      line-height: 1;
      color: inherit;
      padding: 0 2px;
    }
    .role-revoke:hover {
      color: #c53030;
    }
    .roles-box {
      margin-top: 14px;
      padding: 12px;
      background: var(--lp-surface-2);
      border-radius: 10px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .roles-title {
      margin: 0;
      font-size: 14px;
    }
    .role-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .role-add {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .role-add select {
      min-width: 180px;
    }
    .role-requested {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
      border-top: 1px solid #e2e8e4;
      padding-top: 10px;
    }
    .role-requested label {
      font-size: 13px;
    }
    .warn {
      color: #b45309;
      font-size: 12px;
      font-weight: 600;
    }
    .badge-approved { background: #e6f4ea; color: #2f855a; }
    .badge-pending { background: #fff7e6; color: #b45309; }
    .badge-returned { background: #fde8e8; color: #c53030; }
    .actions {
      display: flex;
      gap: 5px;
      justify-content: flex-end;
      flex-wrap: wrap;
    }
    .pager {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-top: 12px;
    }
    .pager-info {
      font-size: 12px;
      color: var(--lp-muted);
    }
    .edit-card {
      margin-top: 16px;
      border: 1px solid var(--lp-primary, #2f855a);
    }
    .req {
      color: #c53030;
      font-size: 12px;
    }
    .extra-branches {
      margin-top: 12px;
      padding: 10px 12px;
      border: 1px dashed var(--lp-muted, #a0aec0);
      border-radius: 8px;
    }
    .extra-title {
      display: block;
      font-size: 13px;
      font-weight: 600;
      margin-bottom: 8px;
    }
    .branch-checks {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 16px;
    }
    .edit-actions {
      display: flex;
      gap: 8px;
      margin-top: 12px;
    }
  `
})
export class UsersAdminComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly canManage = this.auth.isAdminManager();

  readonly allRoles = ALL_ROLES;
  readonly branchAdminRoles = BRANCH_ADMIN_ROLES;
  readonly loops = LOOPS;
  readonly secondRoleStatuses = SECOND_ROLE_STATUS;
  readonly roleLabel = roleLabelFn;

  readonly rows = signal<UserListItem[]>([]);
  readonly total = signal(0);
  readonly stats = signal<Pick<UserListResult, 'pendingCount' | 'missingBranchCount' | 'inactiveCount' | 'pendingSecondRoleCount'>>({
    pendingCount: 0,
    missingBranchCount: 0,
    inactiveCount: 0,
    pendingSecondRoleCount: 0
  });
  readonly branches = signal<Branch[]>([]);
  readonly maktabs = signal<Maktab[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly busyId = signal<number | null>(null);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);

  readonly editing = signal<UserListItem | null>(null);
  readonly editError = signal<string | null>(null);
  readonly formNeedsBranch = signal(false);
  form: EditForm = this.emptyForm();

  q = '';
  roleFilter = '';
  branchFilter: number | null = null;
  statusFilter = '';
  onlyMissingBranch = false;
  includeInactive = true;
  page = signal(1);
  readonly pageSize = 25;
  /** نقش جدید برای افزودن (در کارت ویرایش). */
  grantRole = '';
  /** نقش درخواستیِ ثبت‌نام برای ویرایش (رشتهٔ خالی = حذف). */
  requestedRoleEdit = '';

  ngOnInit(): void {
    this.load();
    this.auth.getBranches().subscribe({ next: (b) => this.branches.set(b), error: () => {} });
    this.auth.getMaktabs().subscribe({ next: (m) => this.maktabs.set(m), error: () => {} });
  }

  pageCount(): number {
    return Math.max(1, Math.ceil(this.total() / this.pageSize));
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.auth
      .adminListUsers({
        search: this.q.trim() || undefined,
        role: this.roleFilter || undefined,
        branchId: this.branchFilter,
        approvalStatus: this.statusFilter || undefined,
        onlyMissingBranch: this.onlyMissingBranch,
        includeInactive: this.includeInactive,
        page: this.page(),
        pageSize: this.pageSize
      })
      .subscribe({
        next: (res) => {
          const items = res.items ?? [];
          this.rows.set(items);
          this.total.set(res.total ?? 0);
          this.stats.set({
            pendingCount: res.pendingCount,
            missingBranchCount: res.missingBranchCount,
            inactiveCount: res.inactiveCount,
            pendingSecondRoleCount: res.pendingSecondRoleCount
          });
          // اگر کارت ویرایش باز است، دادهٔ آن را هم تازه‌سازی کن (نقش‌های جدید/درخواستی).
          const editingId = this.editing()?.id;
          if (editingId !== undefined) {
            const fresh = items.find((u) => u.id === editingId);
            if (fresh) this.editing.set(fresh);
          }
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(err?.error?.message ?? 'خطا در دریافت فهرست کاربران');
        }
      });
  }

  /** با هر تغییر در باجستجو، صفحه به اول برمی‌گردد و فهرست تازه می‌شود. */
  applySearch(): void {
    this.page.set(1);
    this.load();
  }

  onFormRoleChange(): void {
    this.formNeedsBranch.set(this.needsBranch(this.form.role));
  }

  goPage(p: number): void {
    this.page.set(p < 1 ? 1 : p);
    this.load();
  }

  toggleInactive(value: boolean): void {
    this.includeInactive = value;
    this.load();
  }

  filterByApproval(status: string): void {
    this.statusFilter = status;
    this.onlyMissingBranch = false;
    this.page.set(1);
    this.load();
  }

  showMissingBranch(): void {
    this.onlyMissingBranch = true;
    this.statusFilter = '';
    this.includeInactive = true;
    this.page.set(1);
    this.load();
  }

  goApprovals(): void {
    this.router.navigate(['/approvals']);
  }

  needsBranch(role: string): boolean {
    return BRANCH_REQUIRED_ROLES.includes(role);
  }

  /** نقش‌های تکمیلی (بدون نقش اصلی) از roleItems؛ اگر نبود، از secondRole بساز. */
  extraRoles(user: UserListItem): UserRoleItem[] {
    if (user.roleItems && user.roleItems.length > 0) {
      return user.roleItems.filter((it) => it.role !== user.role);
    }
    if (user.secondRole) {
      return [{ role: user.secondRole, status: user.secondRoleStatus ?? 'approved' }];
    }
    return [];
  }

  roleChipClass(it: UserRoleItem): string {
    if (it.status === 'approved') return '';
    if (it.status === 'pending') return 'role-pending';
    return 'role-rejected';
  }

  roleStatusLabel(status: string): string {
    return status === 'pending' ? 'در انتظار' : status === 'rejected' ? 'ردشده' : status;
  }

  /** نقش‌هایی که هنوز فعال نیستند و قابل اعطا هستند. */
  grantableRoles(user: UserListItem): string[] {
    const active = new Set<string>(user.activeRoleList ?? [user.role]);
    for (const r of active) active.add(r.toLowerCase());
    return this.allRoles.filter((r) => !active.has(r.toLowerCase()));
  }

  grantRoleAction(user: UserListItem): void {
    if (!this.grantRole) return;
    const role = this.grantRole;
    this.grantRole = '';
    this.error.set(null);
    this.info.set(null);
    this.busyId.set(user.id);
    this.auth.adminGrantRole(user.id, role).subscribe({
      next: (res) => {
        this.busyId.set(null);
        this.info.set(res.message || `نقش «${this.roleLabel(role)}» افزوده شد.`);
        this.load();
      },
      error: (err) => {
        this.busyId.set(null);
        this.error.set(err?.error?.message ?? 'خطا در افزودن نقش');
      }
    });
  }

  revokeRole(user: UserListItem, role: string): void {
    const sure = window.confirm(`نقش «${this.roleLabel(role)}» از «${user.displayName ?? user.name}» جدا شود؟`);
    if (!sure) return;
    this.error.set(null);
    this.info.set(null);
    this.busyId.set(user.id);
    this.auth.adminRevokeRole(user.id, role).subscribe({
      next: (res) => {
        this.busyId.set(null);
        this.info.set(res.message || `نقش «${this.roleLabel(role)}» عزل شد.`);
        this.load();
      },
      error: (err) => {
        this.busyId.set(null);
        this.error.set(err?.error?.message ?? 'خطا در عزل نقش');
      }
    });
  }

  /** نقش درخواستی ثبت‌نام را تغییر/حذف کن (فوق‌العاده برای مدیر). */
  onRequestedRoleChange(): void {
    const user = this.editing();
    if (!user) return;
    const current = user.requestedRole ?? '';
    if (this.requestedRoleEdit === current) return;
    this.error.set(null);
    this.info.set(null);
    this.busyId.set(user.id);
    this.auth.adminSetRequestedRole(user.id, this.requestedRoleEdit || null).subscribe({
      next: () => {
        this.busyId.set(null);
        this.info.set(this.requestedRoleEdit ? `نقش درخواستی به «${this.roleLabel(this.requestedRoleEdit)}» تغییر کرد.` : 'نقش درخواستی حذف شد.');
        this.load();
      },
      error: (err) => {
        this.busyId.set(null);
        this.error.set(err?.error?.message ?? 'خطا در تغییر نقش درخواستی');
      }
    });
  }

  trackUser(_: number, u: UserListItem): number {
    return u.id;
  }

  approvalLabel(status: string): string {
    return status === 'approved' ? 'تأییدشده' : status === 'pending' ? 'در انتظار' : status === 'rejected' ? 'ردشده' : status;
  }

  approvalClass(status: string): string {
    return status === 'approved' ? 'badge badge-approved' : status === 'pending' ? 'badge badge-pending' : 'badge badge-returned';
  }

  openEdit(user: UserListItem): void {
    this.editError.set(null);
    this.editing.set(user);
    this.grantRole = '';
    this.requestedRoleEdit = user.requestedRole ?? '';
    this.form = {
      name: user.name,
      role: user.role,
      secondRole: user.secondRole ?? '',
      secondRoleStatus: user.secondRoleStatus ?? 'approved',
      branchId: user.branchId,
      // شعبه‌های اضافی = همهٔ شعبه‌های مؤثر به‌جز شعبهٔ اصلی.
      extraBranchIds: (user.branchIds ?? []).filter((id) => id !== user.branchId),
      gender: user.gender ?? '',
      maktabId: null,
      trainingLoop: user.trainingLoop ?? '',
      approvalStatus: user.approvalStatus,
      active: user.active
    };
    this.formNeedsBranch.set(this.needsBranch(this.form.role));
  }

  cancelEdit(): void {
    this.editing.set(null);
    this.editError.set(null);
  }

  private emptyForm(): EditForm {
    return {
      name: '',
      role: 'coach',
      secondRole: '',
      secondRoleStatus: 'approved',
      branchId: null,
      extraBranchIds: [],
      gender: '',
      maktabId: null,
      trainingLoop: '',
      approvalStatus: 'approved',
      active: true
    };
  }

  /** نقش‌های سراسری (admin/manager/مسئولان قرآن) به شعبه متصل نمی‌شوند. */
  isGlobalFormRole(): boolean {
    return GLOBAL_SCOPE_ROLES.includes(this.form.role);
  }

  /** با تغییر نقش: غیر از مدیران شعبه، شعبهٔ اضافی معنا ندارد؛ نقش سراسری شعبه را پاک می‌کند. */
  onFormRoleChangeClearExtras(): void {
    if (GLOBAL_SCOPE_ROLES.includes(this.form.role)) {
      this.form.branchId = null;
      this.form.extraBranchIds = [];
    } else if (!BRANCH_ADMIN_ROLES.includes(this.form.role)) {
      this.form.extraBranchIds = [];
    }
  }

  /** اگر شعبهٔ اصلی روی یکی از شعبه‌های اضافی بیفتد، آن را از فهرست اضافی حذف کن. */
  onFormBranchChange(): void {
    const main = this.form.branchId;
    if (main !== null) {
      const i = this.form.extraBranchIds.indexOf(main);
      if (i >= 0) this.form.extraBranchIds.splice(i, 1);
    }
  }

  toggleExtraBranch(id: number): void {
    const list = this.form.extraBranchIds;
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1);
    else list.push(id);
  }

  /** گزینه‌های چک‌باکس: همهٔ شعبه‌ها به‌جز شعبهٔ اصلیِ فعلی فرم. */
  extraBranchOptions(): Branch[] {
    return this.branches().filter((b) => b.id !== this.form.branchId);
  }

  /** نام شعبه‌های اضافی یک ردیف (برای ستون «شعبه» جدول). */
  extraBranchNames(u: UserListItem): string[] {
    return (u.branchIds ?? [])
      .filter((id) => id !== u.branchId)
      .map((id) => {
        const b = this.branches().find((x) => x.id === id);
        return b ? b.name : `#${id}`;
      });
  }

  saveEdit(): void {
    const user = this.editing();
    if (!user) return;
    this.editError.set(null);

    if (this.needsBranch(this.form.role) && !this.form.branchId) {
      this.editError.set('برای این نقش باید شعبه انتخاب شود.');
      return;
    }
    this.formNeedsBranch.set(this.needsBranch(this.form.role));

    const payload: UpdateUserPayload = {
      name: this.form.name.trim(),
      role: this.form.role,
      branchId: this.form.branchId,
      // رشتهٔ خالی = حذف جنسیت در بکند (null = دست‌نخورده).
      gender: this.form.gender,
      trainingLoop: this.form.trainingLoop || null,
      approvalStatus: this.form.approvalStatus,
      active: this.form.active,
      secondRole: this.form.secondRole || null,
      secondRoleStatus: this.form.secondRole ? this.form.secondRoleStatus : null
    };
    if (this.form.maktabId) payload.maktabId = this.form.maktabId;
    // چندشعبگی: فقط مدیران شعبه — مجموعهٔ کامل (اصلی + اضافی) هم‌راستا می‌شود.
    // نقش‌های دیگر بر اساس field قدیمیِ branchId عمل می‌کنند تا شعبه‌ها دست‌نخورده بمانند.
    if (BRANCH_ADMIN_ROLES.includes(this.form.role)) {
      const ids = new Set<number>();
      if (this.form.branchId !== null) ids.add(this.form.branchId);
      for (const id of this.form.extraBranchIds) {
        if (id !== null && id !== this.form.branchId) ids.add(id);
      }
      payload.branchIds = [...ids];
    } else if (GLOBAL_SCOPE_ROLES.includes(this.form.role)) {
      // نقش سراسری: بی‌شعبه — شعبهٔ اصلی و پیوت هر دو پاک می‌شوند.
      payload.branchId = null;
      payload.branchIds = [];
    }

    this.saving.set(true);
    this.auth.adminUpdateUser(user.id, payload).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.info.set(`تغییرات «${updated.name}» ذخیره شد.`);
        this.editing.set(null);
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.editError.set(err?.error?.message ?? 'خطا در ذخیرۀ تغییرات');
      }
    });
  }

  toggleActive(user: UserListItem): void {
    this.busyId.set(user.id);
    this.error.set(null);
    this.auth.adminSetUserActive(user.id, !user.active).subscribe({
      next: () => {
        this.busyId.set(null);
        this.info.set(user.active ? `دسترسی «${user.displayName ?? user.name}» غیرفعال شد.` : `دسترسی «${user.displayName ?? user.name}» دوباره فعال شد.`);
        this.load();
      },
      error: (err) => {
        this.busyId.set(null);
        this.error.set(err?.error?.message ?? 'خطا در تغییر وضعیت');
      }
    });
  }

  remove(user: UserListItem): void {
    const sure = window.confirm(
      `حذف کامل «${user.displayName ?? user.name}»؟` +
        '\n\nاگر این فرد سابقۀ تربیتی (گزارش، طرح درس، ارزیابی…) داشته باشد، حذف انجام نمی‌شود و سامانه پیشنهاد می‌دهد که حساب را غیرفعال کنید.'
    );
    if (!sure) return;
    this.busyId.set(user.id);
    this.error.set(null);
    this.info.set(null);
    this.auth.adminDeleteUser(user.id).subscribe({
      next: (res) => {
        this.busyId.set(null);
        this.info.set(res.message);
        this.load();
      },
      error: (err) => {
        this.busyId.set(null);
        const body = err?.error as { message?: string } | undefined;
        this.error.set(body?.message ?? 'خطا در حذف کاربر');
      }
    });
  }
}
