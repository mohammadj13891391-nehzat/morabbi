import {
  goalProgress,
  readGoalHistory,
  readWeeklyGoal,
  saveWeeklyGoal,
  setWeeklyGoalAchieved,
  weekKeyOf
} from './weekly-goal';

describe('weekly goal (هدف هفتگی)', () => {
  beforeEach(() => localStorage.clear());

  it('شنبه آغاز هفته است', () => {
    // 2026-12-12 = شنبه؛ 2026-12-13 = یکشنبه (همان هفته)؛ 2026-12-18 = جمعه (همان هفته)
    expect(weekKeyOf(new Date(2026, 11, 12))).toBe('2026-12-12');
    expect(weekKeyOf(new Date(2026, 11, 13))).toBe('2026-12-12');
    expect(weekKeyOf(new Date(2026, 11, 18))).toBe('2026-12-12');
    // 2026-12-19 = شنبۀ هفتهٔ بعد
    expect(weekKeyOf(new Date(2026, 11, 19))).toBe('2026-12-19');
  });

  it('هدف ذخیره می‌شود و با رسیدن هفتۀ جدید می‌میرد', () => {
    const week1 = new Date(2026, 11, 13);
    const goal = saveWeeklyGoal('  هر روز ۵ دقیقه قرآن  ', week1);
    expect(goal?.text).toBe('هر روز ۵ دقیقه قرآن');
    expect(readWeeklyGoal(week1)?.text).toBe('هر روز ۵ دقیقه قرآن');
    // ورودی خالی = پاک کردن
    expect(saveWeeklyGoal('   ', week1)).toBeNull();
    expect(readWeeklyGoal(week1)).toBeNull();
    // هفتۀ جدید: هدف قدیمی دیگر «هدف این هفته» نیست
    saveWeeklyGoal('هدف هفتهٔ اول', week1);
    expect(readWeeklyGoal(new Date(2026, 11, 20))).toBeNull();
  });

  it('تیک محقق‌شدن در تاریخچه هم نوشته می‌شود', () => {
    const d = new Date(2026, 11, 13);
    saveWeeklyGoal('یک هدف', d);
    setWeeklyGoalAchieved(true, d);
    expect(readWeeklyGoal(d)?.achieved).toBe(true);
    expect(readGoalHistory()[0].achieved).toBe(true);
    // بدون هدف جاری، تیک بی‌معناست
    localStorage.removeItem('morabbi.weekly_goal_v1');
    expect(setWeeklyGoalAchieved(true, d)).toBeNull();
  });

  it('حلقۀ پیشرفت: هر هفته یک رکورد، سقف ۸ هفته', () => {
    for (let i = 0; i < 10; i++) {
      const monday = new Date(2026, 10, 2 + i * 7); // چندشنبهٔ هفته‌های پیاپی
      saveWeeklyGoal(`هدف ${i}`, monday);
      setWeeklyGoalAchieved(i % 2 === 0, monday);
    }
    const lastWeekMonday = new Date(2026, 10, 2 + 9 * 7);
    const p = goalProgress(lastWeekMonday);
    // ۸ هفتهٔ اخیر (از جمله جاری)؛ بینشان ۴ تای جفت‌ها محقق شده‌اند
    expect(p.total).toBe(8);
    expect(p.achieved).toBe(4);
    expect(p.percent).toBe(50);
    // بدون داده: صفر، نه تقسیم بر صفر
    localStorage.clear();
    expect(goalProgress()).toEqual({ total: 0, achieved: 0, percent: 0 });
  });
});
