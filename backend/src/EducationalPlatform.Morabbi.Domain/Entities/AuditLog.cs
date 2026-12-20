using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

/// <summary>
/// دفتر ممیزی تغییرات حساس (نقش‌ها، وضعیت حساب، سوییچ نشست).
/// برخلاف ستون‌های «آخرین تغییر» روی MorabbiUser، اینجا تاریخچهٔ کامل و قابل‌اتکا می‌ماند:
/// چه کسی، چه زمانی، از چه به چه.
/// </summary>
[Table("Morabbi_audit_logs")]
public class AuditLog
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    /// <summary>نوع رویداد: user.role.grant / user.role.revoke / user.role.status / user.requested_role / auth.switch_role / user.update …</summary>
    [Column(TypeName = "nvarchar(60)")]
    public string Action { get; set; } = string.Empty;

    /// <summary>کاربری که دربارهٔ او اقدام شده.</summary>
    public int? TargetUserId { get; set; }

    [ForeignKey(nameof(TargetUserId))]
    public MorabbiUser? TargetUser { get; set; }

    /// <summary>کاربرِ انجام‌دهنده (null برای سامانه/SSO).</summary>
    public int? ActorUserId { get; set; }

    [Column(TypeName = "nvarchar(200)")]
    public string? ActorName { get; set; }

    [Column(TypeName = "nvarchar(max)")]
    public string? OldValue { get; set; }

    [Column(TypeName = "nvarchar(max)")]
    public string? NewValue { get; set; }

    [Column(TypeName = "nvarchar(300)")]
    public string? Note { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
