using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

/// <summary>
/// تنها نقطهٔ نوشتن وضعیت یک نقش تکمیلی. جدول Morabbi_user_roles منبع چندنقشی است؛
/// ستون‌های قدیمی SecondRole* هم هم‌زمان نگه داشته می‌شوند تا اگر لازم شد، بازگشت
/// (rollback) بدون مهاجرت داده ممکن باشد و نسخه‌های قدیمی فرانت نشکنند.
/// </summary>
internal static class UserRoleWriter
{
    /// <summary>
    /// ردیف نقش را می‌سازد/به‌روزرسانی می‌کند و ستون‌های قدیمی را هم‌راستا می‌کند.
    /// </summary>
    /// <returns>وضعیت پیشین همان ردیف (null یعنی تازه ساخته شد).</returns>
    public static string? Set(MorabbiUser user, string role, string status, string? actorName)
    {
        var now = DateTime.UtcNow;
        var row = user.Roles.FirstOrDefault(r => r.Role == role);
        var oldStatus = row?.Status;

        if (row is null)
        {
            row = new UserRole { UserId = user.Id, Role = role, RequestedAt = now };
            user.Roles.Add(row);
        }
        row.Status = status;
        row.UpdatedAt = now;

        if (status == RoleNames.Approved)
        {
            row.ApprovedAt = now;
            row.ApprovedByName = actorName;
            row.RevokedAt = null;
            row.RevokedByName = null;
        }
        else if (status == RoleNames.Rejected)
        {
            row.RevokedAt = now;
            row.RevokedByName = actorName;
        }

        // ستون قدیمی «نقش دوم» فقط یک نقش جا می‌شود: آخرین درخواست/تأیید را نگه می‌دارد.
        if (status == RoleNames.Rejected && user.SecondRole == role)
        {
            Clear(user);
        }
        else if (status != RoleNames.Rejected && role != user.Role)
        {
            user.SecondRole = role;
            user.SecondRoleStatus = status;
            user.SecondRoleRequestedAt ??= now;
            if (status == RoleNames.Approved) user.SecondRoleApprovedBy = actorName;
        }
        return oldStatus;
    }

    /// <summary>عزل کامل یک نقش (ردیف + ستون قدیمی).</summary>
    public static void Revoke(AppDbContext db, MorabbiUser user, string role, string? actorName)
    {
        var now = DateTime.UtcNow;
        var row = user.Roles.FirstOrDefault(r => r.Role == role);
        if (row is not null)
        {
            row.Status = RoleNames.Rejected;
            row.RevokedAt = now;
            row.RevokedByName = actorName;
            row.UpdatedAt = now;
        }
        if (user.SecondRole == role) Clear(user);
    }

    /// <summary>حذف ردیف نقش (وقتی همان نقش، نقش اصلی می‌شود تا دوباره‌نویسی نشود).</summary>
    public static void Drop(AppDbContext db, MorabbiUser user, string role)
    {
        var row = user.Roles.FirstOrDefault(r => r.Role == role);
        if (row is null) return;
        user.Roles.Remove(row);
        db.UserRoles.Remove(row);
    }

    public static void Clear(MorabbiUser user)
    {
        user.SecondRole = null;
        user.SecondRoleStatus = null;
        user.SecondRoleRequestedAt = null;
        user.SecondRoleApprovedBy = null;
    }

    /// <summary>نمایش نقش‌ها (اصلی + تکمیلی) با وضعیت — منبع چип‌های UI.</summary>
    public static List<UserRoleItemDto> Items(MorabbiUser u)
    {
        var items = new List<UserRoleItemDto>
        {
            new(u.Role, RoleNames.Approved, u.CreatedAt, u.ApprovedAt)
        };
        if (!string.IsNullOrWhiteSpace(u.SecondRole) && u.SecondRole != u.Role)
        {
            var row = u.Roles.FirstOrDefault(r => r.Role == u.SecondRole);
            items.Add(new UserRoleItemDto(u.SecondRole!,
                u.SecondRoleStatus ?? RoleNames.Pending,
                row?.RequestedAt ?? u.SecondRoleRequestedAt,
                row?.ApprovedAt));
        }
        foreach (var row in u.Roles.Where(r => r.Role != u.Role && r.Role != u.SecondRole)
                     .OrderByDescending(r => r.CreatedAt))
        {
            items.Add(new UserRoleItemDto(row.Role, row.Status, row.RequestedAt, row.ApprovedAt));
        }
        return items;
    }
}
