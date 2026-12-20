namespace EducationalPlatform.Morabbi.Application.Interfaces;

/// <summary>ثبت رویدادهای حساس (نقش/حساب/سوییچ) در دفتر ممیزی.</summary>
public interface IAuditService
{
    Task LogAsync(
        string action,
        int? targetUserId = null,
        int? actorUserId = null,
        string? actorName = null,
        string? oldValue = null,
        string? newValue = null,
        string? note = null);
}
