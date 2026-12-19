using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

/// <summary>
/// یک هفته/جلسه از دورۀ آکادمی. متن درس از سند «طرح درس‌نویسی» پر می‌شود.
/// تمرین همان رکورد واقعی مربی است (طرح درس یا گزارش روزانۀ موجود در سامانه).
/// </summary>
[Table("Morabbi_training_lessons")]
public class TrainingLesson
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    public int CourseId { get; set; }

    [ForeignKey(nameof(CourseId))]
    public TrainingCourse? Course { get; set; }

    /// <summary>شمارۀ هفته (۱..N). ترتیب قفل‌شدن هفتگی همین است.</summary>
    public int WeekNo { get; set; }

    [Column(TypeName = "nvarchar(300)")]
    public string Title { get; set; } = string.Empty;

    /// <summary>متن درس (Markdown).</summary>
    [Column(TypeName = "nvarchar(max)")]
    public string? ContentMd { get; set; }

    /// <summary>LESSON_PLAN | REPORT — نوع تمرین که مربی باید ثبت کند.</summary>
    [Column(TypeName = "nvarchar(20)")]
    public string ExerciseType { get; set; } = "LESSON_PLAN";

    /// <summary>شرح تکلیف (چه چیزی ثبت/تأیید شود).</summary>
    [Column(TypeName = "nvarchar(max)")]
    public string? TaskNote { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
