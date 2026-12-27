using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

/// <summary>
/// بازخورد کاربران سامانه (گزارش مشکل، ایده، پیشنهاد محتوا یا تجربهٔ کاربری)
/// با چرخهٔ رسیدگی: new → in_review → planned → resolved / rejected.
/// با حذف کاربر، بازخورد باقی می‌ماند (UserId = null).
/// </summary>
[Table("Morabbi_user_feedback")]
public class UserFeedback
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    public int? UserId { get; set; }

    [ForeignKey(nameof(UserId))]
    public MorabbiUser? User { get; set; }

    /// <summary>صفحه‌ای که بازخورد از آن ارسال شده (اختیاری).</summary>
    [Column(TypeName = "nvarchar(500)")]
    public string? PageUrl { get; set; }

    /// <summary>راه ارتباطی اختیاری برای بازخورد ناشناسِ صفحهٔ ورود (ایمیل/شماره).</summary>
    [Column(TypeName = "nvarchar(200)")]
    public string? Contact { get; set; }

    /// <summary>bug | idea | content | ux | other</summary>
    [Column(TypeName = "nvarchar(20)")]
    public string Category { get; set; } = "other";

    [Column(TypeName = "nvarchar(4000)")]
    public string Message { get; set; } = string.Empty;

    /// <summary>new | in_review | planned | resolved | rejected</summary>
    [Column(TypeName = "nvarchar(20)")]
    public string Status { get; set; } = "new";

    /// <summary>low | normal | high</summary>
    [Column(TypeName = "nvarchar(10)")]
    public string Priority { get; set; } = "normal";

    [Column(TypeName = "nvarchar(2000)")]
    public string? AdminNote { get; set; }

    /// <summary>نام مدیری که آخرین بار وضعیت را تغییر داده.</summary>
    [Column(TypeName = "nvarchar(200)")]
    public string? ResolvedBy { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
    public DateTime? ResolvedAt { get; set; }

    /// <summary>آخرین باری که صاحب بازخورد پاسخ مدیر را دیده است (برای نشانِ پاسخ تازه).</summary>
    public DateTime? UserSeenAt { get; set; }

    /// <summary>مدیر این بازخورد را مفید دانسته است (امتیاز تشویقی).</summary>
    public bool IsHelpful { get; set; }

    /// <summary>امتیاز تشویقی برای این بازخورد پرداخت شده است.</summary>
    public bool PointsAwarded { get; set; }

    /// <summary>مسیر نسبی تصویر پیوست (اختیاری).</summary>
    [Column(TypeName = "nvarchar(500)")]
    public string? ScreenshotPath { get; set; }

    public ICollection<FeedbackVote> Votes { get; set; } = new List<FeedbackVote>();
}
