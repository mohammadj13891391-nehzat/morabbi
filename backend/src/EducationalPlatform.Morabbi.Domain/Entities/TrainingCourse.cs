using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

/// <summary>
/// دورۀ آموزش مربی (آکادمی). مثلاً «طرح‌درس و گزارش‌نویسی — ۸ هفته».
/// رتبۀ پایان دوره بر پایۀ نمرۀ نهایی (میانگین تمرینات + امتیازهای اضافه) تعیین می‌شود:
/// قبولی ۸۰ / خوب ۹۰ / عالی ۱۰۰ / ممتاز ۱۱۰.
/// </summary>
[Table("Morabbi_training_courses")]
public class TrainingCourse
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Column(TypeName = "nvarchar(200)")]
    public string Title { get; set; } = string.Empty;

    [Column(TypeName = "nvarchar(max)")]
    public string? Description { get; set; }

    /// <summary>سطح دورۀ آموزشی (۱ = پایه). با CoachLevel کاربر فرق دارد.</summary>
    public int CourseLevel { get; set; } = 1;

    /// <summary>کمترین نمرۀ نهایی برای قبولی (پیش‌فرض ۸۰ — مصوب).</summary>
    public int PassScore { get; set; } = 80;

    /// <summary>draft | published | archived</summary>
    [Column(TypeName = "nvarchar(20)")]
    public string Status { get; set; } = "draft";

    /// <summary>تاریخ شروع دوره (مبنای مهلت هفتگی تمرینات).</summary>
    public DateTime? StartsAt { get; set; }

    /// <summary>توضیح پاداش‌ها در یک جمله (نمایش در صفحۀ دورۀ مربی).</summary>
    [Column(TypeName = "nvarchar(500)")]
    public string? BonusNote { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
