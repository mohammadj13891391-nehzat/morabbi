using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

/// <summary>مناسبت‌های تقویم (دینی، ملی، بین‌المللی) — الگوریتم تبدیل تاریخ و نمایش در تقویم جلالی.</summary>
[Table("Morabbi_calendar_occasions")]
public class CalendarOccasion
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    /// <summary>عنوان مناسبت به فارسی.</summary>
    [Column(TypeName = "nvarchar(300)")]
    public string Title { get; set; } = string.Empty;

    /// <summary>دسته‌بندی: religious (دینی)، national (ملی/ایرانی)، international (بین‌المللی).</summary>
    [Column(TypeName = "nvarchar(20)")]
    public string Category { get; set; } = "religious";

    /// <summary>تقویم مبدأ: hijri (هجری قمری)، jalali (جلالی)، gregorian (میلادی).</summary>
    [Column(TypeName = "nvarchar(20)")]
    public string CalendarType { get; set; } = "hijri";

    /// <summary>ماه تقویم مبدأ (۱-۱۲ برای هجری/جلالی/میلادی).</summary>
    public int Month { get; set; }

    /// <summary>روز تقویم مبدأ.</summary>
    public int Day { get; set; }

    /// <summary>توضیحات کوتاه (اختیاری).</summary>
    [Column(TypeName = "nvarchar(max)")]
    public string? Description { get; set; }

    /// <summary>ترتیب نمایش.</summary>
    public int SortOrder { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}