using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

/// <summary>سیاست/خط‌مربی که ستاد تعریف و شعب آن را اجرا می‌کنند (فاز ۳ — پیگیری سیاست‌ها).</summary>
[Table("Morabbi_policies")]
public class Policy
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Column(TypeName = "nvarchar(300)")]
    public string Title { get; set; } = string.Empty;

    [Column(TypeName = "nvarchar(max)")]
    public string? Description { get; set; }

    /// <summary>حوزه: training|evaluation|culture|admin|other</summary>
    [Column(TypeName = "nvarchar(30)")]
    public string Category { get; set; } = "other";

    /// <summary>draft|active|completed|archived</summary>
    [Column(TypeName = "nvarchar(20)")]
    public string Status { get; set; } = "active";

    /// <summary>HIGH|MED|LOW</summary>
    [Column(TypeName = "nvarchar(10)")]
    public string Priority { get; set; } = "MED";

    public DateTime StartDate { get; set; } = DateTime.UtcNow;

    public DateTime? DueDate { get; set; }

    public int? OwnerId { get; set; }

    [ForeignKey(nameof(OwnerId))]
    public MorabbiUser? Owner { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<PolicyBranch> Branches { get; set; } = new List<PolicyBranch>();
}

/// <summary>سطر پیگیری اجرای یک سیاست در یک شعبه.</summary>
[Table("Morabbi_policy_branches")]
public class PolicyBranch
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    public int PolicyId { get; set; }

    [ForeignKey(nameof(PolicyId))]
    public Policy? Policy { get; set; }

    public int BranchId { get; set; }

    [ForeignKey(nameof(BranchId))]
    public Branch? Branch { get; set; }

    /// <summary>درصد پیشرفت اجرا 0..100</summary>
    public int ProgressPercent { get; set; }

    [Column(TypeName = "nvarchar(1000)")]
    public string? Notes { get; set; }

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
