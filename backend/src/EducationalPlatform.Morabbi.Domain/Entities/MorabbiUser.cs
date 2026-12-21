using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace EducationalPlatform.Morabbi.Domain.Entities;

[Table("Morabbi_users")]
public class MorabbiUser
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Column(TypeName = "nvarchar(200)")]
    public string Name { get; set; } = string.Empty;

    [Column(TypeName = "nvarchar(20)")]
    public string? NationalId { get; set; }

    [Column(TypeName = "nvarchar(30)")]
    public string Phone { get; set; } = string.Empty;

    [Column(TypeName = "nvarchar(500)")]
    [JsonIgnore]
    public string? PasswordHash { get; set; }

    [Column(TypeName = "nvarchar(255)")]
    public string? OidcSubject { get; set; }

    [Column(TypeName = "nvarchar(50)")]
    public string Role { get; set; } = "coach";

    /// <summary>
    /// سطح آکادمی مربی: trainee (کارآموز) ← instructor_assistant (مربی یار) ← coach (مربی).
    /// null = تربیت‌یافتۀ پیشین (هم‌راستا با «مربی» رفتار می‌کند).
    /// </summary>
    [Column(TypeName = "nvarchar(30)")]
    public string? CoachLevel { get; set; }

    [Column(TypeName = "nvarchar(50)")]
    public string? TrainingLoop { get; set; }

    [Column(TypeName = "nvarchar(50)")]
    public string? RequestedRole { get; set; }

    /// <summary>نقش دوم (با تأیید مدیر فعال می‌شود).</summary>
    [Column(TypeName = "nvarchar(50)")]
    public string? SecondRole { get; set; }

    /// <summary>pending | approved | rejected — وضعیت همان نقش دوم.</summary>
    [Column(TypeName = "nvarchar(20)")]
    public string? SecondRoleStatus { get; set; }

    public DateTime? SecondRoleRequestedAt { get; set; }

    [Column(TypeName = "nvarchar(200)")]
    public string? SecondRoleApprovedBy { get; set; }

    public int? BranchId { get; set; }

    [ForeignKey(nameof(BranchId))]
    public Branch? Branch { get; set; }

    /// <summary>
    /// شعبه‌های اضافی (غیر از <see cref="BranchId"/>). برای مسئول شعبه / مدیر اجرایی شعبه
    /// که همزمان مسئول بیش از یک شعبه است.
    /// </summary>
    public List<UserBranch> UserBranches { get; set; } = new();

    /// <summary>جنسیت: male | female — برای نمایش «آقای/خانم + نام خانوادگی».</summary>
    [Column(TypeName = "nvarchar(10)")]
    public string? Gender { get; set; }

    public int? MaktabId { get; set; }

    [ForeignKey(nameof(MaktabId))]
    public Maktab? Maktab { get; set; }

    [Column(TypeName = "nvarchar(50)")]
    public string ApprovalStatus { get; set; } = "pending";

    [Column(TypeName = "nvarchar(200)")]
    public string? ApprovedBy { get; set; }

    public DateTime? ApprovedAt { get; set; }
    public bool Active { get; set; } = true;
    public int TotalPoints { get; set; }
    public int RecognitionsCount { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>
    /// نقش‌های تکمیلی (چندنقشی واقعی). نقش اصلی در <see cref="Role"/> می‌ماند تا
    /// منطق موجود (فهرست‌ها/گزارش‌ها) نشکند؛ مجموعهٔ مؤثر = Role + اینها (approved).
    /// </summary>
    public List<UserRole> Roles { get; set; } = new();
}
