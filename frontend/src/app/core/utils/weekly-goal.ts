/**
 * هدف هفتگی مربی (بازخورد #۷ — «چراییِ همین هفته») — محلی در localStorage.
 * فلسفه: یک هدفِ کوچکِ خودانتخاب، هفته را از «کارکردن» به «رسیدن» تبدیل می‌کند.
 * هر شنبه صفحه نو است؛ تاریخچهٔ ۸ هفتهٔ اخیر حلقۀ پیشرفت را می‌سازد.
 * قابل انتقال: داده خالص، بدون Angular.
 */

export interface WeeklyGoal {
  /** ISO تاریخ شنبۀ شروع هفته، مثل 2026-12-13 */
  weekKey: string;
  text: string;
  achieved: boolean;
}

const GOAL_KEY = 'morabbi.weekly_goal_v1';
const HISTORY_KEY = 'morabbi.weekly_goal_history_v1';

/** شنبه، آغاز هفته در تقویم ایرانی. */
export function weekKeyOf(date: Date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (d.getDay() + 1) % 7; // Sat(6)→0, Sun(0)→1, … Fri(5)→6
  d.setDate(d.getDate() - offset);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function writeHistory(record: WeeklyGoal): void {
  try {
    const list = readGoalHistory().filter((g) => g.weekKey !== record.weekKey);
    list.unshift(record);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {
    // نادیده
  }
}

/** هدف همین هفته؛ هفتهٔ جدید یعنی هدف قبلی دیگر معتبر نیست. */
export function readWeeklyGoal(now: Date = new Date()): WeeklyGoal | null {
  try {
    const raw = localStorage.getItem(GOAL_KEY);
    if (!raw) return null;
    const g = JSON.parse(raw) as WeeklyGoal;
    if (!g || typeof g.text !== 'string' || !g.text.trim()) return null;
    return g.weekKey === weekKeyOf(now) ? g : null;
  } catch {
    return null;
  }
}

/** ثبت/ویرایش هدف همین هفته (ورودی خالی = پاک کردن). */
export function saveWeeklyGoal(text: string, now: Date = new Date()): WeeklyGoal | null {
  const clean = text.trim();
  if (!clean) {
    localStorage.removeItem(GOAL_KEY);
    return null;
  }
  const goal: WeeklyGoal = { weekKey: weekKeyOf(now), text: clean, achieved: false };
  try {
    localStorage.setItem(GOAL_KEY, JSON.stringify(goal));
  } catch {
    // نادیده
  }
  writeHistory(goal);
  return goal;
}

/** تیک «محقق شد» — هم روی هدف جاری هم روی رکورد تاریخچه. */
export function setWeeklyGoalAchieved(achieved: boolean, now: Date = new Date()): WeeklyGoal | null {
  const goal = readWeeklyGoal(now);
  if (!goal) return null;
  goal.achieved = achieved;
  try {
    localStorage.setItem(GOAL_KEY, JSON.stringify(goal));
  } catch {
    // نادیده
  }
  writeHistory(goal);
  return goal;
}

/** رکوردها، تازه‌ترین اول. */
export function readGoalHistory(): WeeklyGoal[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const v = JSON.parse(raw);
    return Array.isArray(v) ? (v as WeeklyGoal[]) : [];
  } catch {
    return [];
  }
}

/** آمار حلقۀ پیشرفت: چند هدف در ۸ هفتهٔ اخیر محقق شده است. */
export function goalProgress(now: Date = new Date()): { total: number; achieved: number; percent: number } {
  const week = weekKeyOf(now);
  const map = new Map<string, WeeklyGoal>();
  for (const g of readGoalHistory()) if (g.weekKey !== week) map.set(g.weekKey, g);
  const current = readWeeklyGoal(now);
  if (current) map.set(week, current);
  const recent = [...map.values()].sort((a, b) => (a.weekKey < b.weekKey ? 1 : -1)).slice(0, 8);
  const achieved = recent.filter((g) => g.achieved).length;
  return { total: recent.length, achieved, percent: recent.length ? Math.round((achieved / recent.length) * 100) : 0 };
}
