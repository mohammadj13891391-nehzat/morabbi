import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { AuthUserDto, Branch, Person } from '../../core/models/morabbi.models';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { groupLabel, roleLabel as roleLabelFn, userSecondRole, COACH_LIKE } from '../../core/utils/labels';

@Component({
  selector: 'app-people',
  imports: [CommonModule, FormsModule, RouterLink, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">افراد</h1>
      <div class="toolbar">
        <input type="search" placeholder="جستجو..." [(ngModel)]="search" (ngModelChange)="applyFilter()" />
        <app-help-tip text="اینجا نام، تلفن یا کد ملی را تایپ کنید؛ همان‌طور که می‌نویسید فهرست فیلتر می‌شود." />
        <select
          *ngIf="isCentral()"
          [ngModel]="branchFilter()"
          (ngModelChange)="onBranchFilterChange($event)"
          title="فیلتر بر اساس شعبه"
        >
          <option [ngValue]="null">همهٔ شعب</option>
          <option [ngValue]="0">بدون تخصیص</option>
          <option *ngFor="let b of branches()" [ngValue]="b.id">{{ b.name }}</option>
        </select>
        <app-help-tip *ngIf="isCentral()" text="این کشو فقط برای کادر مرکزی است: فهرست را محدود به یک شعبه کنید؛ «همهٔ شعب» یعنی بدون فیلتر و «بدون تخصیص» یعنی افرادی که به شعبه‌ای وصل نشده‌اند." />
        <button routerLink="/people/new" class="btn" *ngIf="tab() === 'people'">افزودن فرد</button>
        <app-help-tip *ngIf="tab() === 'people'" text="فرم افزودن فرد جدید (شاگرد) را باز می‌کند؛ نام و نام خانوادگی کادر اجباری است، بقیه را بعداً هم می‌توانید کامل کنید." />
      </div>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>

    <div class="tabs" *ngIf="auth.isAdminManager()">
      <button class="tab" [class.tab-on]="tab() === 'people'" (click)="setTab('people')">شاگردان</button>
      <button class="tab" [class.tab-on]="tab() === 'coaches'" (click)="setTab('coaches')">مربیان</button>
      <app-help-tip text="بین دو فهرست جابه‌جا می‌شوید: «شاگردان» متربی‌های ثبت‌شده و «مربیان» مربیان و مسئولان حلقه‌ها با نقش، شعبه و وضعیت تأییدشان." />
    </div>

    <div class="card" *ngIf="tab() === 'people'">
      <div class="empty" *ngIf="filtered().length === 0">فردی یافت نشد.</div>
      <table class="lp-table" *ngIf="filtered().length > 0">
        <thead>
          <tr>
            <th>نام</th>
            <th>کد ملی</th>
            <th>سن</th>
            <th>تلفن</th>
            <th>پایه</th>
            <th>گروه</th>
            <th *ngIf="isCentral()">شعبه</th>
            <th>تاریخ پیوست</th>
            <th><app-help-tip text="در هر ردیف: «ویرایش» فرم همان فرد را با اطلاعاتش باز می‌کند؛ «حذف» پس از تأیید شما، فرد را برای همیشه از فهرست می‌برد."></app-help-tip></th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let p of filtered()">
            <td>
              <strong>{{ p.name }}</strong>
              <div class="note" *ngIf="p.note">{{ p.note }}</div>
            </td>
            <td dir="ltr">{{ p.code || '—' }}</td>
            <td>{{ p.age ?? '—' }}</td>
            <td dir="ltr">{{ p.phone || '—' }}</td>
            <td>{{ p.grade || '—' }}</td>
            <td>
              <span class="badge">{{ groupLabel(p.group) }}</span>
            </td>
            <td *ngIf="isCentral()">{{ p.branchName || 'بدون تخصیص' }}</td>
            <td>{{ p.joinDate || '—' }}</td>
            <td class="actions">
              <a [routerLink]="'/people/' + p.id" class="btn btn-secondary btn-sm">ویرایش</a>
              <button class="btn btn-danger btn-sm" (click)="remove(p)">حذف</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="card" *ngIf="tab() === 'coaches'">
      <div class="empty" *ngIf="filteredCoaches().length === 0">مربی‌ای یافت نشد.</div>
      <table class="lp-table" *ngIf="filteredCoaches().length > 0">
        <thead>
          <tr>
            <th>نام</th>
            <th>تلفن</th>
            <th>نقش</th>
            <th>شعبه</th>
            <th>حلقهٔ تربیتی</th>
            <th>وضعیت <app-help-tip text="وضعیت تأیید مربی: نشانۀ سبز یعنی «تأییدشده»؛ «در انتظار» یعنی هنوز بررسی نشده و «ردشده» یعنی تأیید نگرفته — تا تأیید نشود دسترسی کامل فعال نمی‌شود."></app-help-tip></th>
            <th>امتیاز</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let c of filteredCoaches()">
            <td><strong>{{ c.name }}</strong></td>
            <td dir="ltr">{{ c.phone }}</td>
            <td>{{ roleLabel(c.role) }}<span class="note" *ngIf="secondOf(c)"> + {{ secondOf(c) }}</span></td>
            <td>{{ branchName(c.branchId) }}</td>
            <td>{{ c.trainingLoop || '—' }}</td>
            <td>
              <span class="badge" [class.badge-ok]="c.approvalStatus === 'approved'">
                {{ approvalLabel(c.approvalStatus) }}
              </span>
            </td>
            <td dir="ltr">{{ c.totalPoints }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .tabs {
      display: flex;
      gap: 6px;
      margin-bottom: 12px;
    }
    .tab {
      border: 1px solid var(--lp-border);
      background: var(--lp-surface);
      border-radius: 20px;
      padding: 5px 16px;
      font-size: 13px;
      cursor: pointer;
    }
    .tab-on {
      background: var(--lp-primary, #2f855a);
      color: #fff;
      border-color: var(--lp-primary, #2f855a);
    }
    .badge-ok { background: #e6f4ea; color: #2f855a; }
    .note {
      font-size: 11px;
      color: var(--lp-muted);
      margin-top: 2px;
    }
    .actions {
      display: flex;
      gap: 6px;
      justify-content: flex-end;
    }
  `
})
export class PeopleComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly groupLabel = groupLabel;
  readonly roleLabel = roleLabelFn;
  private readonly router = inject(Router);

  readonly people = signal<Person[]>([]);
  readonly filtered = signal<Person[]>([]);
  readonly tab = signal<'people' | 'coaches'>('people');
  readonly coaches = signal<AuthUserDto[]>([]);
  readonly branches = signal<Branch[]>([]);
  /** فیلتر شعبه برای کادر مرکزی: null=همه، 0=بدون تخصیص، وگرنه id شعبه. */
  readonly branchFilter = signal<number | null>(null);
  readonly branchNames = signal<Record<number, string>>({});
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  search = '';

  ngOnInit(): void {
    if (this.isCentral()) {
      this.auth.getBranches().subscribe({
        next: (bs) => this.branches.set(bs),
        error: () => undefined
      });
    }
    this.load();
    if (this.auth.isAdminManager()) {
      this.loadCoaches();
    }
  }

  /** کادر مرکزی (دید سراسری) — می‌تواند بین شعبه‌ها فیلتر کند. */
  isCentral(): boolean {
    return this.auth.isGlobalScope();
  }

  onBranchFilterChange(v: number | null): void {
    this.branchFilter.set(v);
    this.load();
  }

  setTab(t: 'people' | 'coaches'): void {
    this.tab.set(t);
  }

  private loadCoaches(): void {
    this.auth.getUsers().subscribe({
      next: (users) => this.coaches.set(users.filter((u) => COACH_LIKE.includes(u.role)
        || (u.secondRole && u.secondRoleStatus === 'approved' && COACH_LIKE.includes(u.secondRole)))),
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت مربیان')
    });
    this.auth.getBranches().subscribe({
      next: (branches: Branch[]) => {
        const map: Record<number, string> = {};
        for (const b of branches) map[b.id] = b.name;
        this.branchNames.set(map);
      },
      error: () => {}
    });
  }

  filteredCoaches(): AuthUserDto[] {
    const q = this.search.trim();
    if (!q) return this.coaches();
    return this.coaches().filter(
      (c) => c.name.includes(q) || c.phone.includes(q) || (this.branchName(c.branchId) ?? '').includes(q)
    );
  }

  /** برچسب نقش دوم (تأییدشده یا در انتظار) — خالی اگر نقشی نباشد. */
  secondOf(user: AuthUserDto): string {
    return userSecondRole(user) ?? '';
  }

  branchName(branchId: number | null): string {
    return branchId ? (this.branchNames()[branchId] ?? '—') : '—';
  }

  approvalLabel(status: string): string {
    return status === 'approved' ? 'تأییدشده' : status === 'pending' ? 'در انتظار' : status === 'rejected' ? 'ردشده' : status;
  }

  load(): void {
    const filter = this.isCentral() ? this.branchFilter() : undefined;
    this.auth.getPeople(filter).subscribe({
      next: (list) => {
        this.people.set(list);
        this.applyFilter();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت افراد')
    });
  }

  applyFilter(): void {
    const q = this.search.trim();
    this.filtered.set(
      q
        ? this.people().filter((p) => p.name.includes(q) || (p.phone ?? '').includes(q) || (p.code ?? '').includes(q))
        : this.people()
    );
  }

  remove(p: Person): void {
    if (!window.confirm(`فرد «${p.name}» حذف شود؟`)) return;
    this.auth.deletePerson(p.id).subscribe({
      next: () => {
        this.info.set('فرد حذف شد.');
        this.load();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در حذف فرد')
    });
  }
}
