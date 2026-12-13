using System.Linq.Expressions;
using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Domain.Entities;

namespace EducationalPlatform.Morabbi.Application.Filters;

/// <summary>
/// شرط‌های قابل‌ترجمه به SQL برای «نقش» روی موجودیت کاربر — آگاه از نقش دوم تأییدشده.
/// هر جای کد که کاربر را بر اساس نقش فیلتر می‌کند باید از همین‌جا عبور کند تا
/// فرد «مربی + ارزیاب» در هر دو فهرست دیده شود.
/// </summary>
public static class UserFilters
{
    /// <summary>کاربر این نقش را دارد (نقش اصلی، یا نقش دومِ تأییدشده).</summary>
    public static Expression<Func<MorabbiUser, bool>> HasRole(string role) => u =>
        u.Role == role ||
        (u.SecondRoleStatus == RoleNames.Approved && u.SecondRole == role);

    /// <summary>کاربر حداقل یکی از این نقش‌ها را دارد.</summary>
    public static Expression<Func<MorabbiUser, bool>> HasAnyRole(params string[] roles) => u =>
        roles.Contains(u.Role) ||
        (u.SecondRoleStatus == RoleNames.Approved && roles.Contains(u.SecondRole!));

    /// <summary>خانوادۀ مربی: مربی، دستیار مربی، مربی یار.</summary>
    public static Expression<Func<MorabbiUser, bool>> CoachLike =>
        HasAnyRole(RoleNames.CoachLike);

    /// <summary>نقش‌های ستادی/پشتیبان (دسترسی فراتر از یک مربی).</summary>
    public static Expression<Func<MorabbiUser, bool>> Staff =>
        HasAnyRole(RoleNames.Staff);
}
