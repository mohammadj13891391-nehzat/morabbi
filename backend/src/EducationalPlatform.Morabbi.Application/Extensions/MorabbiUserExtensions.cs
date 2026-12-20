using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Domain.Entities;

namespace EducationalPlatform.Morabbi.Application.Extensions;

/// <summary>
/// خواندن نقش از موجودیت کاربر به‌صورت چندنقشی.
/// منبع حقیقت دیتابیس است (توکن ممکن است کهنه باشد)، پس سرویس‌ها باید
/// <see cref="EffectiveRole"/> را بجای <c>user.Role</c> دریافت کنند.
/// </summary>
public static class MorabbiUserExtensions
{
    /// <summary>
    /// همۀ نقش‌های فعال: نقش اصلی + نقش دوم تأییدشده (سازگاری با دادهٔ قدیم)
    /// + نقش‌های تکمیلی تأییدشدهٔ جدول UserRoles (چندنقشی واقعی).
    /// </summary>
    public static string[] ActiveRoles(this MorabbiUser user)
    {
        var roles = new List<string>(RoleNames.ActiveRoles(user.Role, user.SecondRole, user.SecondRoleStatus));
        foreach (var r in user.Roles)
        {
            if (r.Status == RoleNames.Approved && RoleNames.IsKnown(r.Role) && !roles.Contains(r.Role))
            {
                roles.Add(r.Role);
            }
        }
        return roles.ToArray();
    }

    /// <summary>بالاترین دسترسی؛ برای پارامتر <c>role</c> سرویس‌ها (داشبورد، تحلیل، خروجی…).</summary>
    public static string EffectiveRole(this MorabbiUser user) =>
        RoleNames.Highest(user.ActiveRoles());

    /// <summary>آیا کاربر یکی از این نقش‌ها را دارد؟</summary>
    public static bool HasRole(this MorabbiUser user, params string[] roles) =>
        user.ActiveRoles().Any(roles.Contains);

    /// <summary>نقش دوم تأییدشده (اگر نقشی جز نقش اصلی باشد)، وگرنه null.</summary>
    public static string? ApprovedSecondRole(this MorabbiUser user) =>
        user.SecondRoleStatus == RoleNames.Approved && RoleNames.IsKnown(user.SecondRole)
        && user.SecondRole != user.Role
            ? user.SecondRole
            : null;
}
