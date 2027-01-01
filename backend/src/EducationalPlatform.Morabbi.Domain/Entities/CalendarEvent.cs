using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

/// <summary>رویدادهای تقویم مربی: مناسبت‌ها، اردوها، جلسات، امتحانات و سایر برنامه‌ها.</summary>
[Table("Morabbi_calendar_events")]
public class CalendarEvent
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    /// <summary>عنوان رویداد.</summary>
    [Column(TypeName = "nvarchar(300)")]
    public string Title { get; set; } = string.Empty;

    /// <summary>نوع رویداد: occasion (مناسبت)، trip (اردو)، session (جلسه)، exam (امتحان)، other.</summary>
    [Column(TypeName = "nvarchar(30)")]
    public string EventType { get; set; } = "other";

    /// <summary>تاریخ شروع به صورت ISO «yyyy-MM-dd» (میلادی).</summary>
    [Column(TypeName = "nvarchar(10)")]
    public string StartDate { get; set; } = string.Empty;

    /// <summary>تاریخ پایان (اختیاری؛ برای رویدادهای چندروزه).</summary>
    [Column(TypeName = "nvarchar(10)")]
    public string? EndDate { get; set; }

    /// <summary>مکان (اختیاری).</summary>
    [Column(TypeName = "nvarchar(300)")]
    public string? Location { get; set; }

    /// <summary>مناسبت مرتبط (اختیاری).</summary>
    public int? OccasionId { get; set; }

    [ForeignKey(nameof(OccasionId))]
    public CalendarOccasion? Occasion { get; set; }

    /// <summary>شعبه مرتبط (اختیاری؛ null = همهٔ شعب).</summary>
    public int? BranchId { get; set; }

    [ForeignKey(nameof(BranchId))]
    public Branch? Branch { get; set; }

    /// <summary>مسئول/مالک رویداد.</summary>
    public int? OwnerId { get; set; }

    [ForeignKey(nameof(OwnerId))]
    public MorabbiUser? Owner { get; set; }

    /// <summary>وضعیت رویداد: proposed (پیشنهادی — از سمت مربی)، active (تأییدشده)، rejected (ردشده).</summary>
    [Column(TypeName = "nvarchar(20)")]
    public string Status { get; set; } = "active";

    /// <summary>فهرست کارهای پیش‌رویداد به‌صورت JSON (مثلاً: پرچم، پوستر، هماهنگی).</summary>
    [Column(TypeName = "nvarchar(max)")]
    public string? TasksJson { get; set; }

    /// <summary>یادداشت‌ها و جزئیات تکمیلی.</summary>
    [Column(TypeName = "nvarchar(max)")]
    public string? Notes { get; set; }

    /// <summary>زمان ارسال یادآوری ۵ روز قبل (برای جلوگیری از ارسال تکراری).</summary>
    public DateTime? Reminder5SentAt { get; set; }

    /// <summary>زمان ارسال یادآوری ۳ روز قبل (برای جلوگیری از ارسال تکراری).</summary>
    public DateTime? Reminder3SentAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }
}