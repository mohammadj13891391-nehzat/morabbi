import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { HelpTipComponent } from '../../shared/help-tip.component';
import { JalaliDateInputComponent } from '../../shared/jalali-date-input.component';
import { AuthService } from '../../core/services/api.service';
import { CalendarEvent, CalendarOccasion, CreateCalendarEventPayload } from '../../core/models/morabbi.models';
import {
  JALALI_MONTHS,
  formatJalali,
  fromJalali,
  jalaliFromIso,
  jalaliMonthLength,
  localTodayIso,
  toFaDigits,
  toJalali
} from '../../core/utils/jalali';
import { HIJRI_MONTHS, hijriOccurrences } from '../../core/utils/hijri';

interface CalendarDay {
  /** ISO میلادی (yyyy-MM-dd) — null برای خانه‌های خالی ابتدا/انتها */
  iso: string | null;
  dayNumber: number | null;
  isToday: boolean;
  isWeekend: boolean;
  events: CalendarEvent[];
  occasions: OccasionEntry[];
}

interface OccasionEntry {
  date: Date;
  iso: string;
  occasion: CalendarOccasion;
}

interface EventFormState {
  title: string;
  eventType: string;
  startIso: string;
  endIso: string;
  hasEnd: boolean;
  location: string;
  occasionId: number | null;
  branchId: number | null;
  tasksText: string;
  notes: string;
}

const EVENT_TYPE_LABELS: Record<string, string> = {
  occasion: 'مناسبت',
  trip: 'اردو',
  session: 'جلسه',
  exam: 'آزمون',
  other: 'سایر'
};

const CATEGORY_LABELS: Record<string, string> = {
  religious: 'دینی',
  national: 'ملی',
  international: 'بین‌المللی'
};

@Component({
  selector: 'app-calendar',
  imports: [CommonModule, FormsModule, HelpTipComponent, JalaliDateInputComponent],
  templateUrl: './calendar.component.html',
  styleUrl: './calendar.component.css'
})
export class CalendarComponent {
  private readonly auth = inject(AuthService);
  private readonly api = this.auth;

  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);

  // ---- وضعیت ماه ----
  readonly todayIso = this.isoOf(new Date());
  readonly viewYear = signal<number>(toJalali(new Date()).jy);
  readonly viewMonth = signal<number>(toJalali(new Date()).jm);

  readonly occasions = signal<CalendarOccasion[]>([]);
  readonly events = signal<CalendarEvent[]>([]);
  readonly proposed = signal<CalendarEvent[]>([]);
  readonly branches = signal<{ id: number; name: string }[]>([]);

  // ---- نقش‌ها (هم‌راستا با قفل سرور) ----
  readonly canCreate = computed(() =>
    this.auth.hasRole('admin', 'manager', 'branch_manager', 'branch_exec_manager', 'coach', 'coach_assistant', 'instructor_assistant'));
  readonly canApprove = computed(() =>
    this.auth.hasRole('admin', 'manager', 'branch_manager', 'branch_exec_manager'));
  readonly isGlobal = computed(() => this.auth.hasRole('admin', 'manager'));
  readonly userId = computed(() => this.auth.user()?.id ?? null);

  readonly monthTitle = computed(() =>
    `${JALALI_MONTHS[this.viewMonth() - 1]} ${toFaDigits(this.viewYear())}`);

  readonly days = computed<CalendarDay[]>(() => this.buildMonthGrid());

  /** مناسبت‌های افتاده در ماه نمایش (با تبدیل هجری/میلادی/شمسی). */
  readonly monthOccasions = computed<OccasionEntry[]>(() => this.computeMonthOccasions());

  readonly eventList = computed<CalendarEvent[]>(() =>
    this.events().slice().sort((a, b) => a.startDate.localeCompare(b.startDate)));

  // ---- فرم ----
  readonly showForm = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly form = signal<EventFormState>(this.emptyForm());

  readonly formTasks = signal<string[]>([]);

  formStartInput = '';
  formEndInput = '';

  ngOnInit(): void {
    const t = toJalali(new Date());
    this.viewYear.set(t.jy);
    this.viewMonth.set(t.jm);

    this.api.getCalendarOccasions().subscribe({
      next: (list) => this.occasions.set(list),
      error: () => this.error.set('فهرست مناسبت‌ها بارگذاری نشد.')
    });

    if (this.canApprove()) {
      this.api.getProposedCalendarEvents().subscribe({
        next: (list) => this.proposed.set(list),
        error: () => this.proposed.set([])
      });
    }

    if (this.isGlobal()) {
      this.api.getBranches().subscribe({
        next: (list) => this.branches.set(list.map((b) => ({ id: b.id, name: b.name }))),
        error: () => this.branches.set([])
      });
    }

    this.loadMonth();
  }

  readonly toFa = toFaDigits;

  // ---- ناوبری ماه ----

  prevMonth(): void {
    let m = this.viewMonth() - 1;
    let y = this.viewYear();
    if (m === 0) { m = 12; y -= 1; }
    this.viewMonth.set(m);
    this.viewYear.set(y);
    this.loadMonth();
  }

  nextMonth(): void {
    let m = this.viewMonth() + 1;
    let y = this.viewYear();
    if (m === 13) { m = 1; y += 1; }
    this.viewMonth.set(m);
    this.viewYear.set(y);
    this.loadMonth();
  }

  goToday(): void {
    const j = toJalali(new Date());
    this.viewYear.set(j.jy);
    this.viewMonth.set(j.jm);
    this.loadMonth();
  }

  private loadMonth(): void {
    this.loading.set(true);
    this.error.set(null);

    // یک ماه قبل و بعد برای پوشش رویدادهای چندروزه.
    const [from, to] = this.monthRangeIso();
    const fromPad = this.padIso(from, -30);
    const toPad = this.padIso(to, 30);

    this.api.getCalendarEvents(fromPad, toPad)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (list) => this.events.set(list),
        error: (e) => {
          this.events.set([]);
          this.error.set(e?.status === 403 ? 'دسترسی به این تقویم را ندارید.' : 'رویدادها بارگذاری نشد.');
        }
      });
  }

  /** [from, to] به‌صورت ISO میلادی برای پوشش کامل ماه جلالی نمایش. */
  private monthRangeIso(): [string, string] {
    const len = jalaliMonthLength(this.viewYear(), this.viewMonth());
    const first = fromJalali({ jy: this.viewYear(), jm: this.viewMonth(), jd: 1 });
    const last = fromJalali({ jy: this.viewYear(), jm: this.viewMonth(), jd: len });
    return [this.isoOf(first), this.isoOf(last)];
  }

  /** ISO را n روز جابه‌جا می‌کند (برای padding بازهٔ درخواست). */
  private padIso(iso: string, days: number): string {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
    if (!m) return iso;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days);
    return this.isoOf(d);
  }

  // ---- ساختار شبکه ماه ----

  private buildMonthGrid(): CalendarDay[] {
    const jy = this.viewYear();
    const jm = this.viewMonth();
    const len = jalaliMonthLength(jy, jm);
    const first = fromJalali({ jy, jm, jd: 1 });
    // ستون‌ها: شنبه..جمعه (index 0 = شنبه). getDay(): 0=یکشنبه
    const startCol = (first.getDay() + 1) % 7;

    const eventMap = this.buildEventDayMap();
    const occMap = this.buildOccasionDayMap();

    const days: CalendarDay[] = [];
    for (let i = 0; i < startCol; i += 1) days.push({ iso: null, dayNumber: null, isToday: false, isWeekend: false, events: [], occasions: [] });

    for (let d = 1; d <= len; d += 1) {
      const date = fromJalali({ jy, jm, jd: d });
      const iso = this.isoOf(date);
      days.push({
        iso,
        dayNumber: d,
        isToday: iso === this.todayIso,
        isWeekend: date.getDay() === 5, // جمعه
        events: eventMap.get(iso) ?? [],
        occasions: occMap.get(iso) ?? []
      });
    }
    return days;
  }

  /** رویدادها را روی همهٔ روزهایی که پوشش می‌دهند (شروع تا پایان) نگاشت می‌کند. */
  private buildEventDayMap(): Map<string, CalendarEvent[]> {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of this.events()) {
      const start = this.parseIsoDate(ev.startDate);
      if (!start) continue;
      const end = ev.endDate ? (this.parseIsoDate(ev.endDate) ?? start) : start;
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const iso = this.isoOf(d);
        const list = map.get(iso) ?? [];
        list.push(ev);
        map.set(iso, list);
      }
    }
    return map;
  }

  /** مناسبت‌های ثابت را روی تاریخ‌های میلادیِ افتاده در این ماه نگاشت می‌کند. */
  private buildOccasionDayMap(): Map<string, OccasionEntry[]> {
    const map = new Map<string, OccasionEntry[]>();
    for (const entry of this.computeMonthOccasions()) {
      const list = map.get(entry.iso) ?? [];
      list.push(entry);
      map.set(entry.iso, list);
    }
    return map;
  }

  /** همۀ مناسبت‌های ماه جاری با تبدیل تقویم هر دسته. */
  private computeMonthOccasions(): OccasionEntry[] {
    const [fromIso, toIso] = this.monthRangeIso();
    const from = new Date(fromIso);
    const to = new Date(toIso);
    const entries: OccasionEntry[] = [];

    for (const occ of this.occasions()) {
      try {
        if (occ.calendarType === 'hijri') {
          for (const d of hijriOccurrences(occ.month, occ.day, from, to)) {
            entries.push({ date: d, iso: this.isoOf(d), occasion: occ });
          }
        } else if (occ.calendarType === 'jalali') {
          if (occ.month === this.viewMonth()) {
            const d = fromJalali({ jy: this.viewYear(), jm: occ.month, jd: occ.day });
            entries.push({ date: d, iso: this.isoOf(d), occasion: occ });
          }
        } else {
          // gregorian: روز/ماه میلادی را در سال‌های مربوطه جستجو می‌کنیم (ممکن است دو بار بیفتد).
          const gy = Number(fromIso.slice(0, 4));
          const gy2 = Number(toIso.slice(0, 4));
          for (const year of new Set([gy, gy2])) {
            const d = new Date(year, occ.month - 1, occ.day);
            if (d >= from && d <= to) entries.push({ date: d, iso: this.isoOf(d), occasion: occ });
          }
        }
      } catch { /* تاریخ نامعتبر — نادیده گرفته می‌شود */ }
    }

    entries.sort((a, b) => a.date.getTime() - b.date.getTime() || a.occasion.sortOrder - b.occasion.sortOrder);
    return entries;
  }

  // ---- فرم ----

  openCreate(): void {
    this.editingId.set(null);
    const todayIso = localTodayIso();
    this.form.set({ ...this.emptyForm(), startIso: todayIso });
    this.formTasks.set([]);
    this.formStartInput = todayIso;
    this.formEndInput = '';
    this.showForm.set(true);
    this.error.set(null);
  }

  openEdit(ev: CalendarEvent): void {
    this.editingId.set(ev.id);
    const tasks = this.parseTasks(ev.tasksJson);
    this.form.set({
      title: ev.title,
      eventType: ev.eventType,
      startIso: ev.startDate,
      endIso: ev.endDate ?? '',
      hasEnd: !!ev.endDate,
      location: ev.location ?? '',
      occasionId: ev.occasionId,
      branchId: ev.branchId,
      tasksText: tasks.join('\n'),
      notes: ev.notes ?? ''
    });
    this.formTasks.set(tasks);
    this.formStartInput = ev.startDate;
    this.formEndInput = ev.endDate ?? '';
    this.showForm.set(true);
    this.error.set(null);
  }

  closeForm(): void {
    this.showForm.set(false);
    this.editingId.set(null);
  }

  onFormStartChange(iso: string): void {
    this.formStartInput = iso;
    this.form.update((f) => ({ ...f, startIso: iso }));
  }

  onFormEndChange(iso: string): void {
    this.formEndInput = iso;
    this.form.update((f) => ({ ...f, endIso: iso }));
  }

  addTask(): void {
    const t = this.form().tasksText.trim();
    if (!t) return;
    this.formTasks.update((list) => [...list, t]);
    this.form.update((f) => ({ ...f, tasksText: '' }));
  }

  removeTask(i: number): void {
    this.formTasks.update((list) => list.filter((_, idx) => idx !== i));
  }

  saveEvent(): void {
    const f = this.form();
    if (!f.title.trim() || !f.startIso) {
      this.error.set('عنوان و تاریخ شروع الزامی است.');
      return;
    }
    if (f.hasEnd && f.endIso && f.endIso < f.startIso) {
      this.error.set('تاریخ پایان نمی‌تواند قبل از شروع باشد.');
      return;
    }

    const payload: CreateCalendarEventPayload = {
      title: f.title.trim(),
      eventType: f.eventType,
      startDate: f.startIso,
      endDate: f.hasEnd && f.endIso ? f.endIso : null,
      location: f.location.trim() || null,
      occasionId: f.occasionId,
      branchId: f.branchId,
      tasksJson: this.formTasks().length ? JSON.stringify(this.formTasks()) : null,
      notes: f.notes.trim() || null
    };

    this.saving.set(true);
    this.error.set(null);
    const id = this.editingId();
    const req = id != null
      ? this.api.updateCalendarEvent(id, payload)
      : this.api.createCalendarEvent(payload);

    req.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: (ev) => {
        this.info.set(id != null ? 'رویداد به‌روزرسانی شد.'
          : ev.status === 'proposed' ? 'پیشنهاد شما ثبت شد و در انتظار تأیید مدیر است.'
          : 'رویداد ثبت شد.');
        this.closeForm();
        this.loadMonth();
        if (this.canApprove()) this.reloadProposed();
      },
      error: () => this.error.set(id != null ? 'ویرایش رویداد نامعتبر بود (یا اجازه ندارید).' : 'ساخت رویداد نامعتبر بود.')
    });
  }

  deleteEvent(ev: CalendarEvent): void {
    if (!confirm(`«${ev.title}» حذف شود؟`)) return;
    this.api.deleteCalendarEvent(ev.id).subscribe({
      next: () => {
        this.info.set('رویداد حذف شد.');
        this.loadMonth();
        if (this.canApprove()) this.reloadProposed();
      },
      error: () => this.error.set('حذف نامعتبر بود (یا اجازه ندارید).')
    });
  }

  approve(ev: CalendarEvent): void {
    this.api.approveCalendarEvent(ev.id).subscribe({
      next: () => {
        this.info.set(`«${ev.title}» تأیید شد.`);
        this.loadMonth();
        this.reloadProposed();
      },
      error: () => this.error.set('تأیید نامعتبر بود.')
    });
  }

  reject(ev: CalendarEvent): void {
    if (!confirm(`«${ev.title}» رد شود؟`)) return;
    this.api.rejectCalendarEvent(ev.id).subscribe({
      next: () => {
        this.info.set(`«${ev.title}» رد شد.`);
        this.loadMonth();
        this.reloadProposed();
      },
      error: () => this.error.set('رد نامعتبر بود.')
    });
  }

  private reloadProposed(): void {
    this.api.getProposedCalendarEvents().subscribe({
      next: (list) => this.proposed.set(list),
      error: () => {}
    });
  }

  // ---- ابزارهای نمایش ----

  eventLabel(ev: CalendarEvent): string {
    return EVENT_TYPE_LABELS[ev.eventType] ?? ev.eventType;
  }

  /** تاریخ رویداد به‌صورت شمسی: «۱۲ تیر ۱۴۰۵» یا «۱۲ تا ۱۴ تیر ۱۴۰۵». */
  formatEventDate(ev: CalendarEvent): string {
    const s = jalaliFromIso(ev.startDate);
    if (!s) return ev.startDate;
    const base = formatJalali(s);
    if (!ev.endDate) return base;
    const e = jalaliFromIso(ev.endDate);
    if (!e) return base;
    // اگر ماه و سال یکی است، فقط روز دوم را نشان می‌دهیم: «۱۲ تا ۱۴ تیر ۱۴۰۵».
    if (e.jy === s.jy && e.jm === s.jm) return `${toFaDigits(s.jd)} تا ${toFaDigits(e.jd)} ${JALALI_MONTHS[s.jm - 1]} ${toFaDigits(s.jy)}`;
    return `${base} تا ${formatJalali(e)}`;
  }

  /** تاریخ کوتاه مناسبت برای پنل کناری: «۱۲ تیر». */
  formatShortDate(entry: OccasionEntry): string {
    const j = toJalali(entry.date);
    return `${toFaDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]}`;
  }

  categoryLabel(c: string): string {
    return CATEGORY_LABELS[c] ?? c;
  }

  occasionByCategory(category: string): CalendarOccasion[] {
    return this.occasions().filter((o) => o.category === category);
  }

  /** نمایش هجری یک مناسبت: «۱۵ رمضان». */
  occasionHijriText(o: CalendarOccasion): string {
    return o.calendarType === 'hijri'
      ? `${toFaDigits(o.day)} ${HIJRI_MONTHS[o.month - 1] ?? ''}`
      : '';
  }

  statusLabel(s: string): string {
    return s === 'proposed' ? 'در انتظار تأیید' : s === 'active' ? 'تأییدشده' : 'ردشده';
  }

  statusClass(s: string): string {
    return s === 'proposed' ? 'badge badge-pending'
      : s === 'active' ? 'badge badge-approved'
      : 'badge badge-rejected';
  }

  taskList(ev: CalendarEvent): string[] {
    return this.parseTasks(ev.tasksJson);
  }

  /** آیا کاربر فعلی فقط مربی‌خانواده است (برچسب دکمهٔ ثبت). */
  isCoachOnly(): boolean {
    const role = this.auth.effectiveRole();
    return role === 'coach' || role === 'coach_assistant' || role === 'instructor_assistant';
  }

  trackByIso(_i: number, d: CalendarDay): string {
    return d.iso ?? `pad-${_i}`;
  }

  trackByEventId(_i: number, ev: CalendarEvent): number { return ev.id; }
  trackByOccId(_i: number, e: OccasionEntry): number { return e.occasion.id; }

  canEditEvent(ev: CalendarEvent): boolean {
    if (this.isCoachOnly()) {
      return ev.status === 'proposed' && ev.ownerId === this.userId();
    }
    return this.auth.hasRole('admin', 'manager', 'branch_manager', 'branch_exec_manager');
  }

  canDeleteEvent(ev: CalendarEvent): boolean {
    return this.auth.hasRole('admin', 'manager', 'branch_manager', 'branch_exec_manager');
  }

  // ---- ابزارهای داخلی ----

  private emptyForm(): EventFormState {
    return {
      title: '',
      eventType: 'occasion',
      startIso: '',
      endIso: '',
      hasEnd: false,
      location: '',
      occasionId: null,
      branchId: null,
      tasksText: '',
      notes: ''
    };
  }

  private parseTasks(json: string | null): string[] {
    if (!json) return [];
    try {
      const arr = JSON.parse(json);
      return Array.isArray(arr) ? arr.map(String) : [];
    } catch { return []; }
  }

  private parseIsoDate(iso: string): Date | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  private isoOf(d: Date): string {
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }
}