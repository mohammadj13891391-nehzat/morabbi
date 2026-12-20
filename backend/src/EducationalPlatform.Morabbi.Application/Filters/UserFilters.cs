using System.Linq.Expressions;
using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Domain.Entities;

namespace EducationalPlatform.Morabbi.Application.Filters;

/// <summary>
/// شرط‌های قابل‌ترجمه به SQL برای «نقش» روی موجودیت کاربر — آگاه از نقش دوم تأییدشده
/// و نقش‌های تکمیلی جدول Morabbi_user_roles (چندنقشی واقعی).
/// هر جای کد که کاربر را بر اساس نقش فیلتر می‌کند باید از همین‌جا عبور کند تا
/// فرد «مربی + ارزیاب» در هر دو فهرست دیده شود.
/// </summary>
public static class UserFilters
{
    /// <summary>کاربر این نقش را دارد (اصلی، یا تکمیلی تأییدشده).</summary>
    public static Expression<Func<MorabbiUser, bool>> HasRole(string role) => u =>
        u.Role == role ||
        (u.SecondRoleStatus == RoleNames.Approved && u.SecondRole == role) ||
        u.Roles.Any(r => r.Role == role && r.Status == RoleNames.Approved);

    /// <summary>کاربر حداقل یکی از این نقش‌ها را دارد.</summary>
    public static Expression<Func<MorabbiUser, bool>> HasAnyRole(params string[] roles) => u =>
        roles.Contains(u.Role) ||
        (u.SecondRoleStatus == RoleNames.Approved && roles.Contains(u.SecondRole!)) ||
        u.Roles.Any(r => roles.Contains(r.Role) && r.Status == RoleNames.Approved);

    /// <summary>
    /// کاربر فعالِ بی‌شعبه که نقشش شعبه می‌خواهد (شمارنده/فیلتر «کمبود شعبه»).
    /// باید به‌صورت expression داده شود نه فراخوانی متد، تا به SQL ترجمه شود.
    /// </summary>
    public static Expression<Func<MorabbiUser, bool>> MissingBranch => u =>
        u.Active && !u.BranchId.HasValue &&
        (RoleNames.RequiresBranch.Contains(u.Role)
            || u.SecondRoleStatus == RoleNames.Approved
                && u.SecondRole != null && RoleNames.RequiresBranch.Contains(u.SecondRole)
            || u.Roles.Any(r => r.Status == RoleNames.Approved
                && RoleNames.RequiresBranch.Contains(r.Role)));

    /// <summary>خانوادۀ مربی: مربی، دستیار مربی، مربی یار.</summary>
    public static Expression<Func<MorabbiUser, bool>> CoachLike =>
        HasAnyRole(RoleNames.CoachLike);

    /// <summary>نقش‌های ستادی/پشتیبان (دسترسی فراتر از یک مربی).</summary>
    public static Expression<Func<MorabbiUser, bool>> Staff =>
        HasAnyRole(RoleNames.Staff);
}
