using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

/// <summary>
/// مدرک پایان دورۀ آکادمی. نمرۀ نهایی = میانگین تمرینات (از ۱۰۰) + پاداش‌ها (حداکثر ۱۵):
/// +۵ همه به‌موقع · +۵ هیچ بازگشتی · +۵ پروژۀ پایانی ۹۰+.
/// رتبه: PASS ≥۸۰ · GOOD ≥۹۰ · EXCELLENT ≥۱۰۰ · SUPERB ≥۱۱۰ (مصوب کاربر).
/// </summary>
[Table("Morabbi_training_certifications")]
public class TrainingCertification
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    public int EnrollmentId { get; set; }

    [ForeignKey(nameof(EnrollmentId))]
    public TrainingEnrollment? Enrollment { get; set; }

    public int UserId { get; set; }

    [ForeignKey(nameof(UserId))]
    public MorabbiUser? User { get; set; }

    public int CourseId { get; set; }

    [ForeignKey(nameof(CourseId))]
    public TrainingCourse? Course { get; set; }

    /// <summary>شمارۀ یکتای مدرک، مثلاً MOR-AAD-0001.</summary>
    [Column(TypeName = "nvarchar(40)")]
    public string CertificateNo { get; set; } = string.Empty;

    public decimal BaseScore { get; set; }
    public int BonusPoints { get; set; }
    public decimal FinalScore { get; set; }

    /// <summary>PASS | GOOD | EXCELLENT | SUPERB</summary>
    [Column(TypeName = "nvarchar(20)")]
    public string Grade { get; set; } = "PASS";

    public int IssuedById { get; set; }

    [ForeignKey(nameof(IssuedById))]
    public MorabbiUser? IssuedBy { get; set; }

    public DateTime IssuedAt { get; set; } = DateTime.UtcNow;
}
