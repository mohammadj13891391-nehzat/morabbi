using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

/// <summary>
/// ثبت‌نام یک مربی در یک دورۀ آکادمی. وضعیت: active | completed | failed.
/// </summary>
[Table("Morabbi_training_enrollments")]
public class TrainingEnrollment
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    public int CourseId { get; set; }

    [ForeignKey(nameof(CourseId))]
    public TrainingCourse? Course { get; set; }

    public int UserId { get; set; }

    [ForeignKey(nameof(UserId))]
    public MorabbiUser? User { get; set; }

    public int? BranchId { get; set; }

    [ForeignKey(nameof(BranchId))]
    public Branch? Branch { get; set; }

    /// <summary>active | completed | failed</summary>
    [Column(TypeName = "nvarchar(20)")]
    public string Status { get; set; } = "active";

    public DateTime StartedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAt { get; set; }

    /// <summary>نمرۀ نهایی پس از صدور مدرک (میانگین + پاداش).</summary>
    public decimal? FinalScore { get; set; }

    /// <summary>PASS | GOOD | EXCELLENT | SUPERB — رتبۀ مدرک.</summary>
    [Column(TypeName = "nvarchar(20)")]
    public string? Grade { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
