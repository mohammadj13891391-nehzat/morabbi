using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

/// <summary>
/// دفتر ممیزی. عمداً SaveChanges جدا ندارد؛ در تراکنش فراخوان ذخیره می‌شود
/// (همهٔ مسیرهای نقش‌ها خودشانه SaveChanges می‌کنند).
/// </summary>
public class AuditService : IAuditService
{
    private readonly AppDbContext _db;

    public AuditService(AppDbContext db)
    {
        _db = db;
    }

    public async Task LogAsync(
        string action,
        int? targetUserId = null,
        int? actorUserId = null,
        string? actorName = null,
        string? oldValue = null,
        string? newValue = null,
        string? note = null)
    {
        _db.AuditLogs.Add(new AuditLog
        {
            Action = action,
            TargetUserId = targetUserId,
            ActorUserId = actorUserId,
            ActorName = actorName,
            OldValue = oldValue,
            NewValue = newValue,
            Note = note,
            CreatedAt = DateTime.UtcNow
        });
        await Task.CompletedTask;
    }
}
