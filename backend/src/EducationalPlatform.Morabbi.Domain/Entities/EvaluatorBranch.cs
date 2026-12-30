using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

/// <summary>
/// «ارزیاب ↔ شعبه‌های تحت ارزیابی» — قاعدهٔ حریم سند طوفان فکری §۳-الف:
/// وقتی برای ارزیابی ثبت شد (Active)، دامنهٔ ارزیابی همان شعبه‌هاست؛
/// استثنای «تجمیع در ضرورت» همین‌جا با Reason شفاف ثبت می‌شود.
/// بدون هیچ ردیف فعال، دامنه باز است (جدا از خودارزیابیِ شعبهٔ خودِ ارزیاب — که همیشه ممنوع است).
/// </summary>
[Table("Morabbi_evaluator_branches")]
public class EvaluatorBranch
{
    public int Id { get; set; }
    public int EvaluatorId { get; set; }
    public int BranchId { get; set; }
    /// <summary>علت/توجیه (لازم برای استثناهای «تجمیع در ضرورت»؛ برای تخصیص عادی اختیاری).</summary>
    public string? Reason { get; set; }
    public bool Active { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(EvaluatorId))]
    public MorabbiUser? Evaluator { get; set; }

    [ForeignKey(nameof(BranchId))]
    public Branch? Branch { get; set; }
}
