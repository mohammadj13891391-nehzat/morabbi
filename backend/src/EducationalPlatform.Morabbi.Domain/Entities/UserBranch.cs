using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

/// <summary>
/// «شعبۀ دوم و بعد» یک کاربر. شعبۀ اصلی همان <see cref="MorabbiUser.BranchId"/> است و
/// این جدول شعبه‌های اضافی را نگه می‌دارد — مثلاً مسئول شعبه‌ای که همزمان مسئول دو شعبه
/// است (بانو امین + بانو طاهایی). کلید ترکیبی (UserId, BranchId) تکرار را می‌بندد.
/// </summary>
[Table("Morabbi_user_branches")]
public class UserBranch
{
    public int UserId { get; set; }
    public int BranchId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(UserId))]
    public MorabbiUser? User { get; set; }

    [ForeignKey(nameof(BranchId))]
    public Branch? Branch { get; set; }
}
