export const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'پیش‌نویس',
  SUBMITTED: 'ثبت‌شده',
  UNDER_REVIEW: 'در حال بررسی',
  APPROVED: 'تأییدشده',
  RETURNED: 'بازمگردانده‌شده'
};

export const ROLE_LABELS: Record<string, string> = {
  admin: 'مدیر سامانه',
  manager: 'مسئول مرکزی',
  branch_manager: 'مسئول شعبه',
  branch_exec_manager: 'مدیر اجرایی شعبه',
  coach: 'مربی',
  instructor_assistant: 'دستیار مربی',
  coach_assistant: 'مربی یار',
  evaluator: 'ارزیاب',
  brothers_skills_supervisor: 'سرپرست مهارت‌های برادران',
  sisters_skills_supervisor: 'سرپرست مهارت‌های خواهران',
  quran_officer: 'مسئول قرآن',
  quran_officer_brothers: 'مسئول قرآن برادران',
  quran_officer_sisters: 'مسئول قرآن خواهران'
};

// نقش‌هایی که کاربر می‌تواند در ثبت‌نام درخواست کند (مدیر سامانه بینشان نیست).
export const REQUESTABLE_ROLES = [
  'coach', 'coach_assistant', 'instructor_assistant', 'branch_manager', 'evaluator'
];

// همۀ نقش‌ها — برای فیلتر و ویرایش توسط مدیر.
export const ALL_ROLES = [
  'admin', 'manager', 'branch_manager', 'branch_exec_manager', 'coach', 'coach_assistant',
  'instructor_assistant', 'evaluator', 'brothers_skills_supervisor', 'sisters_skills_supervisor',
  'quran_officer', 'quran_officer_brothers', 'quran_officer_sisters'
];

// مدیران شعبه: «مسئول شعبه» + «مدیر اجرایی شعبه» — هر دو می‌توانند همزمان چند شعبه داشته باشند.
export const BRANCH_ADMIN_ROLES = ['branch_manager', 'branch_exec_manager'];

// نقش‌های «سراسری» — به شعبه متصل نمی‌شوند (همان RoleNames.GlobalScope در بکند).
// در فرم کاربر فیلد شعبه برای این نقش‌ها پنهان است.
export const GLOBAL_SCOPE_ROLES = [
  'admin', 'manager', 'quran_officer', 'quran_officer_brothers', 'quran_officer_sisters'
];

// این نقش‌ها حتماً به شعبه نیاز دارند (همان RoleNames.RequiresBranch در بکند).
// ⚠️ branch_manager در این فهرست نیست: مسئول شعبه‌ای که هنوز شعبه ندارد، «بدون دامنه»
// می‌ماند (۴۰۳ + راهنما) و هرگز دادهٔ سراسری نمی‌بیند.
export const BRANCH_REQUIRED_ROLES = ['coach', 'coach_assistant', 'instructor_assistant'];

// خانوادۀ مربی: مربی، مربی یار، دستیار مربی (همان CoachLike در بکند).
export const COACH_LIKE = ['coach', 'coach_assistant', 'instructor_assistant'];

export function roleLabel(role: string | null | undefined): string;
export function roleLabel(role: string | null | undefined, fallback: string): string;
export function roleLabel(role: string | null | undefined, fallback = '—'): string {
  if (!role) return fallback;
  return ROLE_LABELS[role] ?? role;
}

export const NOTIFICATION_TYPE_LABELS: Record<string, string> = {
  info: 'اطلاع‌رسانی',
  recognition: 'تشویق',
  points: 'امتیاز',
  policy: 'بخشنامه',
  report_returned: 'بازگشت گزارش',
  plan_returned: 'بازگشت طرح درس',
  plan_model: 'طرح الگو شد',
  report_model: 'گزارش الگو شد',
  evaluation_done: 'ارزیابی انجام شد',
  feedback_new: 'بازخورد تازه',
  feedback_resolved: 'پاسخ بازخورد',
  feedback_digest: 'خلاصهٔ بازخورد',
  comment: 'کامنت جدید',
  smart_reminder: 'یادآوری هوشمند',
  training_report_week: 'گزارش آماری هفتگی',
  training_report_biweek: 'گزارش آماری دو هفتگی',
  training_report_month: 'گزارش آماری ماهانه',
  academy_enrolled: 'ثبت‌نام آکادمی',
  academy_submission_passed: 'قبولی تمرین دوره',
  academy_submission_returned: 'بازگشت تمرین دوره',
  academy_ready: 'آمادهٔ مدرک',
  academy_failed: 'دورۀ ناموفق',
  academy_certificate: 'صدور مدرک'
};

export const FEEDBACK_CATEGORY_LABELS: Record<string, string> = {
  bug: 'مشکل فنی',
  idea: 'ایده',
  content: 'محتوا',
  ux: 'تجربهٔ کاربری',
  other: 'سایر'
};

export const FEEDBACK_STATUS_LABELS: Record<string, string> = {
  new: 'جدید',
  in_review: 'در بررسی',
  planned: 'در برنامه',
  resolved: 'انجام شد',
  rejected: 'رد شد'
};

export const FEEDBACK_PRIORITY_LABELS: Record<string, string> = {
  low: 'پایین',
  normal: 'متوسط',
  high: 'بالا'
};

export function feedbackCategoryLabel(c: string | null | undefined): string {
  if (!c) return '—';
  return FEEDBACK_CATEGORY_LABELS[c] ?? c;
}

export function feedbackStatusLabel(s: string | null | undefined): string {
  if (!s) return '—';
  return FEEDBACK_STATUS_LABELS[s] ?? s;
}

export function feedbackPriorityLabel(p: string | null | undefined): string {
  if (!p) return '—';
  return FEEDBACK_PRIORITY_LABELS[p] ?? p;
}

export function statusLabel(status: string | null | undefined): string {
  if (!status) return '—';
  return STATUS_LABELS[status] ?? status;
}

// متن نقش دوم برای نمایش: «مربی یار» یا «مسئول شعبه (در انتظار)»؛ null اگر نقشی نباشد.
export function userSecondRole(user: { secondRole?: string | null; secondRoleStatus?: string | null } | null): string | null {
  if (!user) return null;
  if (user.secondRole && user.secondRoleStatus === 'approved') {
    return ROLE_LABELS[user.secondRole] ?? user.secondRole;
  }
  if (user.secondRole && user.secondRoleStatus === 'pending') {
    return `${ROLE_LABELS[user.secondRole] ?? user.secondRole} (در انتظار)`;
  }
  return null;
}

export function notificationTypeLabel(type: string): string {
  return NOTIFICATION_TYPE_LABELS[type] ?? type;
}

export const GROUP_LABELS: Record<string, string> = {
  '': 'بدون گروه',
  ESTEGHLATI: 'استقامتی',
  NIMESORAT: 'نیمه‌سرعتی',
  SORATI: 'سرعتی'
};

export const TASK_PRIORITY_LABELS: Record<string, string> = {
  HIGH: 'بالا',
  MED: 'متوسط',
  LOW: 'پایین'
};

export const ATTENDANCE_STATUS_LABELS: Record<string, string> = {
  PRESENT: 'حاضر',
  ABSENT: 'غایب'
};

export function groupLabel(g: string | null | undefined): string {
  if (!g) return GROUP_LABELS[''];
  return GROUP_LABELS[g] ?? g;
}

export function taskPriorityLabel(p: string | null | undefined): string {
  if (!p) return '—';
  return TASK_PRIORITY_LABELS[p] ?? p;
}

export function attendanceStatusLabel(s: string | null | undefined): string {
  if (!s) return '—';
  return ATTENDANCE_STATUS_LABELS[s] ?? s;
}

// «نوع طرح» = ستون PlanType (nvarchar(50)) در طرح درس و گزارش روزانه.
// در دیتابیس همان token انگلیسی ذخیره می‌شود؛ اینجا فقط فارسی‌سازی نمایش و کشویی است.
export const PLAN_TYPE_LABELS: Record<string, string> = {
  session: 'تک‌جلسه‌ای',
  daily: 'روزانه',
  weekly: 'هفتگی',
  biweekly: 'دوهفته‌ای',
  monthly: 'ماهانه'
};

export function planTypeLabel(t: string | null | undefined): string {
  const v = (t ?? '').trim();
  if (!v) return '—';
  return PLAN_TYPE_LABELS[v.toLowerCase()] ?? v;
}

// گزینه‌های کشویی + نگه‌داشتن مقدارهای کهنه که در فهرست نیستند (تا دادهٔ کاربر گم نشود).
// اگر مقدار فعلی فقط با بزرگی حرف یا فاصله فرق دارد، همان رشتهٔ اصلی به عنوان value برمی‌گردد
// تا <option> انتخاب‌شده با مقدار فرم یکی بماند و کاربر ناگهان گزینهٔ خالی نبیند.
export function selectOptionsFor(
  labels: Record<string, string>,
  current?: string | null
): { value: string; label: string }[] {
  const raw = current ?? '';
  const v = raw.trim();
  const known = v ? labels[v.toLowerCase()] : undefined;
  const base = Object.entries(labels).map(([value, label]) => ({ value, label }));
  if (known) {
    return base.map((o) => (o.value === v.toLowerCase() ? { value: raw, label: known } : o));
  }
  const list = [...base];
  if (v) list.push({ value: raw, label: `سایر: ${raw}` });
  return list;
}

export function planTypeOptions(current?: string | null): { value: string; label: string }[] {
  return selectOptionsFor(PLAN_TYPE_LABELS, current);
}

// «الگوی گزارش» = ترتیب چیدمان بخش‌ها و «سبک گزارش» = شیوۀ نگارش — فهرست بسته بر اساس
// کتاب گزارش‌نویسیِ نهضت (تقدّمِ زمانی/قیاس/استقرایی و توصیفی/تحلیلی/انتقادی/تجویزی).
// مثل نوعِ طرح، در دیتابیس همان token انگلیسی ذخیره می‌شود؛ اینجا فقط نمایش فارسی + حفظ مقدار کهنه.
export const REPORT_PATTERN_LABELS: Record<string, string> = {
  chronological: 'تقدّم زمانی',
  deductive: 'قیاسی',
  inductive: 'استقرایی'
};

export const REPORT_STYLE_LABELS: Record<string, string> = {
  descriptive: 'توصیفی',
  analytical: 'تحلیلی',
  critical: 'انتقادی',
  prescriptive: 'تجویزی'
};

// پیش‌فرض‌های کتاب: گزارش روزانه بر پایۀ «تقدّمِ زمانی» و سبک «توصیفی» (زیربنای سبک‌های دیگر).
export const DEFAULT_REPORT_PATTERN = 'chronological';
export const DEFAULT_REPORT_STYLE = 'descriptive';

export function reportPatternLabel(v: string | null | undefined): string {
  const t = (v ?? '').trim();
  if (!t) return '—';
  return REPORT_PATTERN_LABELS[t.toLowerCase()] ?? t;
}

export function reportStyleLabel(v: string | null | undefined): string {
  const t = (v ?? '').trim();
  if (!t) return '—';
  return REPORT_STYLE_LABELS[t.toLowerCase()] ?? t;
}

export function reportPatternOptions(current?: string | null): { value: string; label: string }[] {
  return selectOptionsFor(REPORT_PATTERN_LABELS, current);
}

export function reportStyleOptions(current?: string | null): { value: string; label: string }[] {
  return selectOptionsFor(REPORT_STYLE_LABELS, current);
}

export function parseJsonList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const text = raw.trim();
  if (!text) return [];
  try {
    const v = JSON.parse(text);
    if (Array.isArray(v)) {
      return v
        .map((x) => (typeof x === 'string' ? x : JSON.stringify(x)))
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
    }
    if (typeof v === 'string') return splitList(v);
    return [];
  } catch {
    // دادهٔ قدیمی/دست‌نویس: رشتهٔ آزاد (مثلاً «a، b») — پنهانش نمی‌کنیم
    return splitList(text);
  }
}

function splitList(text: string): string[] {
  const inner = text.trim().replace(/^\[/, '').replace(/\]$/, '');
  return inner
    .split(/[،,؛;\n]/)
    .map((s) => s.trim().replace(/^["']|["']$/g, ''))
    .filter((s) => s.length > 0);
}

export function parseJsonRecord(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const v = JSON.parse(raw);
    if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>;
    return {};
  } catch {
    return {};
  }
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('fa-IR');
  } catch {
    return iso;
  }
}

/** سطح آکادمی مربی (نردبان تربیت): کارآموز ← مربی یار ← مربی. */
export function coachLevelLabel(level: string | null | undefined): string {
  switch (level) {
    case 'trainee':
      return 'کارآموز';
    case 'coach_assistant':
      return 'مربی یار';
    case 'coach':
      return 'مربی';
    default:
      return 'مربی'; // تربیت‌یافتۀ پیشین
  }
}

/** رتبۀ مدرک آکادمی (آستانه‌های مصوب: ۸۰/۹۰/۱۰۰/۱۱۰). */
export function academyGradeLabel(grade: string | null | undefined): string {
  switch (grade) {
    case 'SUPERB':
      return 'ممتاز';
    case 'EXCELLENT':
      return 'عالی';
    case 'GOOD':
      return 'خوب';
    case 'PASS':
      return 'مقبول';
    default:
      return '—';
  }
}
