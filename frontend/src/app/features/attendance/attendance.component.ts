import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/api.service';
import { Attendance, Branch, Person } from '../../core/models/morabbi.models';
import { attendanceStatusLabel, groupLabel } from '../../core/utils/labels';

@Component({
  selector: 'app-attendance',
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <h1 class="page-title">حضور و غیاب</h1>
      <div class="toolbar">
        <input type="date" [(ngModel)]="date" (ngModelChange)="load()" dir="ltr" />
        <button class="btn" [disabled]="busy()" (click)="saveAll()">ثبت همه</button>
      </div>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <!-- ثبت سریع فرد (بازخورد #29): بدون کد ملی و فرم کامل؛ فقط نام (+ گروه و شعبه برای کادر مرکزی) -->
    <div class="card" style="margin-bottom: 16px">
      <h3 class="card-title">ثبت سریع فرد</h3>
      <div class="grid-2">
        <div class="field">
          <label>نام و نام خانوادگی *</label>
          <input [(ngModel)]="quickName" placeholder="مثلا: فاطمه احمدی" />
        </div>
        <div class="field">
          <label>گروه</label>
          <select [(ngModel)]="quickGroup">
            <option value="">بدون گروه</option>
            <option value="ESTEGHLATI">استقامتی</option>
            <option value="NIMESORAT">نیمه‌سرعتی</option>
            <option value="SORATI">سرعتی</option>
          </select>
        </div>
        <div class="field" *ngIf="isCentral()">
          <label>شعبه</label>
          <select [(ngModel)]="quickBranchId">
            <option [ngValue]="null">بدون تخصیص</option>
            <option *ngFor="let b of branches()" [ngValue]="b.id">{{ b.name }}</option>
          </select>
        </div>
      </div>
      <button class="btn btn-secondary" [disabled]="quickBusy() || !quickName.trim()" (click)="quickAdd()">
        افزودن به فهرست
      </button>
      <span class="note" *ngIf="quickHint()">{{ quickHint() }}</span>
    </div>

    <div class="card">
      <div class="empty" *ngIf="rows().length === 0">فردی ثبت نشده است. با «ثبت سریع فرد» بالای همین صفحه، بدون فرم کامل ثبت کنید.</div>
      <table class="lp-table" *ngIf="rows().length > 0">
        <thead>
          <tr>
            <th>نام</th>
            <th>گروه</th>
            <th>وضعیت</th>
            <th>علت غیبت</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let r of rows()">
            <td>
              <strong>{{ r.person?.name ?? '—' }}</strong>
            </td>
            <td>
              <span class="badge">{{ groupLabel(r.person?.group) || 'بدون گروه' }}</span>
            </td>
            <td>
              <label class="choice">
                <input type="radio" [name]="'att' + r.personId" [value]="'PRESENT'" [(ngModel)]="r.status" (ngModelChange)="onStatusChange(r)" />
                حاضر
              </label>
              <label class="choice">
                <input type="radio" [name]="'att' + r.personId" [value]="'ABSENT'" [(ngModel)]="r.status" (ngModelChange)="onStatusChange(r)" />
                غایب
              </label>
            </td>
            <td>
              <input
                *ngIf="r.status === 'ABSENT'"
                class="note-input"
                [(ngModel)]="r.note"
                placeholder="علت غیبت (اختیاری)…"
              />
              <span class="note" *ngIf="r.status !== 'ABSENT' && r.note">{{ r.note }}</span>
              <span class="note" *ngIf="r.status === 'ABSENT' && !r.note">—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="card" style="margin-top: 16px">
      <h3 class="card-title">تاریخچه حضور (۷ روز اخیر)</h3>
      <div class="empty" *ngIf="history().length === 0">رویدادی ثبت نشده است.</div>
      <table class="lp-table" *ngIf="history().length > 0">
        <thead>
          <tr>
            <th>تاریخ</th>
            <th>نام</th>
            <th>وضعیت</th>
            <th>علت غیبت</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let h of history()">
            <td>{{ h.date }}</td>
            <td>{{ h.person?.name ?? '—' }}</td>
            <td>
              <span
                class="badge"
                [class.badge-approved]="h.status === 'PRESENT'"
                [class.badge-rejected]="h.status === 'ABSENT'"
              >
                {{ attendanceStatusLabel(h.status) }}
              </span>
            </td>
            <td>
              <span class="note">{{ h.note || '—' }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .choice {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin-left: 14px;
      margin-bottom: 0;
    }
    .choice input {
      width: auto;
    }
    .note-input {
      width: 100%;
      min-width: 160px;
      padding: 4px 8px;
      border: 1px solid var(--lp-border);
      border-radius: 8px;
      font-size: 13px;
    }
    .note {
      font-size: 11px;
      color: var(--lp-muted);
    }
  `
})
export class AttendanceComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly attendanceStatusLabel = attendanceStatusLabel;
  readonly groupLabel = groupLabel;

  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly rows = signal<Array<{ personId: number; person: Person | null; status: string; note: string }>>([]);
  readonly history = signal<Attendance[]>([]);
  readonly branches = signal<Branch[]>([]);

  // ثبت سریع
  quickName = '';
  quickGroup = '';
  quickBranchId: number | null = null;
  readonly quickBusy = signal(false);
  readonly quickHint = signal<string | null>(null);

  date = new Date().toISOString().slice(0, 10);

  /** کادر مرکزی (دید سراسری) می‌تواند شعبهٔ فرد را هنگام ثبت سریع انتخاب کند. */
  isCentral(): boolean {
    return this.auth.isGlobalScope();
  }

  ngOnInit(): void {
    if (this.isCentral()) {
      this.auth.getBranches().subscribe({
        next: (bs) => this.branches.set(bs),
        error: () => undefined
      });
    }
    this.load();
  }

  load(): void {
    this.auth.getPeople().subscribe({
      next: (people) => {
        this.rows.set(people.map((p) => ({ personId: p.id, person: p, status: 'PRESENT', note: '' })));
        this.auth.getAttendance(this.date).subscribe({
          next: (list) => {
            for (const a of list) {
              const row = this.rows().find((r) => r.personId === a.personId);
              if (row) {
                row.status = a.status;
                row.note = a.note ?? '';
              }
            }
            this.rows.set([...this.rows()]);
          },
          error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت وضعیت حضور')
        });
      },
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت افراد')
    });
    this.auth.getAttendanceHistory(undefined, 7).subscribe({
      next: (h) => this.history.set(h),
      error: () => undefined
    });
  }

  /** هنگام تغییر وضعیت، علت غیبتِ بی‌ربط پاک می‌شود (غایب نبود → علت لازم نیست). */
  onStatusChange(row: { status: string; note: string }): void {
    if (row.status !== 'ABSENT') row.note = '';
    this.rows.set([...this.rows()]);
  }

  /** ثبت سریع فقط-نام (بازخورد #29). کادر شعبه‌ای: فرد به شعبۀ خودش می‌رود. */
  quickAdd(): void {
    const name = this.quickName.trim();
    if (!name) return;
    this.quickBusy.set(true);
    this.error.set(null);
    this.info.set(null);
    this.quickHint.set(null);
    this.auth
      .createPerson({
        name,
        group: this.quickGroup || '',
        branchId: this.isCentral() ? this.quickBranchId : undefined
      })
      .subscribe({
        next: () => {
          this.quickBusy.set(false);
          this.quickName = '';
          this.quickGroup = '';
          this.quickBranchId = null;
          this.info.set(`«${name}» به فهرست اضافه شد.`);
          this.load();
        },
        error: (err) => {
          this.quickBusy.set(false);
          this.error.set(err?.error?.message ?? 'خطا در ثبت سریع فرد');
        }
      });
  }

  saveAll(): void {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    const rows = this.rows();
    if (rows.length === 0) {
      this.busy.set(false);
      this.error.set('فردی برای ثبت وجود ندارد.');
      return;
    }
    let done = 0;
    let failed = 0;
    for (const r of rows) {
      const note = r.status === 'ABSENT' ? r.note.trim() : '';
      this.auth
        .setAttendance({
          personId: r.personId,
          date: this.date,
          status: r.status,
          note: note || null
        })
        .subscribe({
          next: () => {
            done++;
            if (done + failed === rows.length) {
              this.busy.set(false);
              if (failed > 0) {
                this.error.set(`${failed} مورد با خطا ثبت نشد.`);
              } else {
                this.info.set('وضعیت حضور ثبت شد.');
              }
              this.load();
            }
          },
          error: () => {
            failed++;
            if (done + failed === rows.length) {
              this.busy.set(false);
              this.error.set(`${failed} مورد با خطا ثبت نشد.`);
            }
          }
        });
    }
  }
}
