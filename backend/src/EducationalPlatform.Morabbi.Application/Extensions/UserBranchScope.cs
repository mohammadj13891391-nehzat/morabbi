using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Domain.Entities;

namespace EducationalPlatform.Morabbi.Application.Extensions;

/// <summary>
/// resolver متمرکز «دامنۀ شعبه» — تنها جایی که تصمیم می‌شود چه کاربری چه شعبه‌هایی می‌بیند.
/// همهٔ کنترلرها/سرویس‌های شعبه‌ای باید از <see cref="Resolve"/> عبور کنند تا چندشعبگی
/// (مسئول شعبه/مدیر اجرایی با دو شعبهٔ همزمان) و بی‌شعبگی نقش‌های سراسری یک‌جا رعایت شود.
/// </summary>
public static class UserBranchScope
{
    /// <summary>
    /// دامنۀ مؤثر کاربر بر اساس نقشِ نشست.
    /// </summary>
    /// <param name="user">کاربر (باید <c>UserBranches</c> هم‌راهش Include شده باشد).</param>
    /// <param name="sessionRole">نقشِ نشست (در سوییچ، همان نقش انتخابی؛ وگرنه null = بالاترین نقش).</param>
    public static BranchScope Resolve(MorabbiUser user, string? sessionRole = null)
    {
        var role = sessionRole ?? user.EffectiveRole();

        // ۱) نقش‌های سراسری (مدیر کل/مدیر/مسئول قرآن) — بدون شعبه، دید کل سامانه.
        if (RoleNames.IsGlobalScope(role))
        {
            return BranchScope.Global;
        }

        // ۲) مدیران شعبه (مسئول شعبه + مدیر اجرایی) — شعبهٔ اصلی + شعبه‌های اضافی.
        //    بی‌شعبه = «هیچ» (نه سراسری) — همان قاعدهٔ قدیمی.
        if (RoleNames.BranchAdmins.Contains(role))
        {
            var ids = new List<int>();
            if (user.BranchId.HasValue) ids.Add(user.BranchId.Value);
            if (user.UserBranches is not null)
            {
                foreach (var ub in user.UserBranches)
                {
                    if (ub is not null && ub.BranchId > 0 && !ids.Contains(ub.BranchId))
                    {
                        ids.Add(ub.BranchId);
                    }
                }
            }
            return new BranchScope(ids.Distinct().ToArray());
        }

        // ۳) بقیهٔ نقش‌ها (مربی/ارزیاب/ناظر) — فقط شعبهٔ اصلی.
        if (user.BranchId.HasValue)
        {
            return BranchScope.Of(user.BranchId.Value);
        }

        // ارزیاب/ناظر بی‌شعبه پیش از این دید سراسری داشتند — حفظ می‌شود.
        return role is RoleNames.Evaluator or RoleNames.BrothersSkillsSupervisor or RoleNames.SistersSkillsSupervisor
            ? BranchScope.Global
            : BranchScope.None;
    }
}
