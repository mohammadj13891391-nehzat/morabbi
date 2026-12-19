using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

/// <summary>
/// حلقۀ اتصال «هفتۀ دورۀ آموزشی» به «تمرین واقعی مربی»: یک طرح درس یا گزارش موجود.
/// نمره از همان چرخۀ ارزیابی/تأیید فعلی می‌آید؛ این جدول فقط ثبت وضعیت هفتۀ دورۀ مربی است.
/// وضعیت: open | submitted | passed | rejected
/// </summary>
[Table("Morabbi_training_submissions")]
public class TrainingSubmission
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    public int EnrollmentId { get; set; }

    [ForeignKey(nameof(EnrollmentId))]
    public TrainingEnrollment? Enrollment { get; set; }

    public int LessonId { get; set; }

    [ForeignKey(nameof(LessonId))]
    public TrainingLesson? Lesson { get; set; }

    /// <summary>مربی (برای کوئری‌های «تمرینات من» بدون راه‌پله).</summary>
    public int UserId { get; set; }

    [ForeignKey(nameof(UserId))]
    public MorabbiUser? User { get; set; }

    /// <summary>LESSON_PLAN | REPORT</summary>
    [Column(TypeName = "nvarchar(20)")]
    public string TargetType { get; set; } = "LESSON_PLAN";

    /// <summary>شناسۀ طرح درس یا گزارش روزانۀ واقعی.</summary>
    public int TargetId { get; set; }

    /// <summary>open | submitted | passed | rejected</summary>
    [Column(TypeName = "nvarchar(20)")]
    public string Status { get; set; } = "open";

    /// <summary>نمرۀ این تمرین (از ۱۰۰) — از ارزیابی دستی یا میانگین معیارها.</summary>
    public decimal? Score { get; set; }

    /// <summary>آیا دفعۀ اول تأیید شد؟ (پاداش «بدون بازگشت» به این نگاه می‌کند)</summary>
    public bool FirstTryPassed { get; set; }

    /// <summary>ثبت تمرین تا مهلت همان هفته بود؟ (پاداش «به‌موقع»)</summary>
    public bool OnTime { get; set; }

    public DateTime? SubmittedAt { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public int? ReviewedById { get; set; }

    [Column(TypeName = "nvarchar(500)")]
    public string? ReviewNote { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
