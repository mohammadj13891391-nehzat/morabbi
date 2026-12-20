using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

/// <summary>
/// یک نقش تکمیلی کاربر (فراتر از نقش اصلی <see cref="MorabbiUser.Role"/>).
/// جایگزین چند-ستونهٔ «نقش دوم» می‌شود و امکان بیش از دو نقش را می‌دهد.
/// مدیر (admin/manager) نقش اعطا/عزل می‌کند؛ کاربر هم می‌تواند درخواست بدهد (pending).
/// </summary>
[Table("Morabbi_user_roles")]
public class UserRole
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    public int UserId { get; set; }

    [ForeignKey(nameof(UserId))]
    public MorabbiUser? User { get; set; }

    /// <summary>کلید نقش (mrajoo به RoleNames.All).</summary>
    [Column(TypeName = "nvarchar(50)")]
    public string Role { get; set; } = string.Empty;

    /// <summary>pending | approved | rejected — فقط approved در توکن/دسترسی شمرده می‌شود.</summary>
    [Column(TypeName = "nvarchar(20)")]
    public string Status { get; set; } = "pending";

    public DateTime? RequestedAt { get; set; }

    [Column(TypeName = "nvarchar(200)")]
    public string? RequestedByName { get; set; }

    public DateTime? ApprovedAt { get; set; }

    [Column(TypeName = "nvarchar(200)")]
    public string? ApprovedByName { get; set; }

    /// <summary>زمان عزل (null یعنی هنوز فعال/در گردش است).</summary>
    public DateTime? RevokedAt { get; set; }

    [Column(TypeName = "nvarchar(200)")]
    public string? RevokedByName { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
