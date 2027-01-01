using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

/// <summary>
/// بازنگری (نسخۀ قبلی) یک سند — گزارش روزانه یا طرح درس.
/// هر ویرایش، مقدار قبل از ویرایش را در این جدول آرشیو می‌کند
/// تا تاریخچۀ «چه کسی، کِی، چه چیزی را عوض کرد» برای نویسنده و مدیران قابل‌دیدن باشد.
/// </summary>
[Table("Morabbi_document_revisions")]
public class DocumentRevision
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    /// <summary>نوع سند: «report» یا «lesson_plan».</summary>
    [Column(TypeName = "nvarchar(20)")]
    public string EntityType { get; set; } = string.Empty;

    public int EntityId { get; set; }

    /// <summary>ویرایشگر (نویسنده یا مدیر).</summary>
    public int EditorId { get; set; }

    [ForeignKey(nameof(EditorId))]
    public MorabbiUser? Editor { get; set; }

    /// <summary>
    /// شرح تغییرات به‌صورت JSON — آرایه‌ای از فیلدهای عوض‌شده با مقدار قبل و بعد
    /// (برای نمایش diff در فرانت: چه چیزی حذف/اضافه شده).
    /// </summary>
    [Column(TypeName = "nvarchar(max)")]
    public string Changes { get; set; } = "[]";

    /// <summary>خلاصۀ یک‌خطیِ تغییر (برای نمایش سریع در فهرست تاریخچه).</summary>
    [Column(TypeName = "nvarchar(500)")]
    public string? Summary { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}