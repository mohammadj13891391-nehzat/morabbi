using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EducationalPlatform.Morabbi.Domain.Entities;

/// <summary>
/// رأی «من هم این را می‌خواهم» روی بازخوردهای در جریان؛ هر کاربر فقط یک رأی
/// برای هر بازخورد دارد (ایندکس یکتا) و با زدن دوباره پس گرفته می‌شود.
/// </summary>
[Table("Morabbi_feedback_votes")]
public class FeedbackVote
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    public int FeedbackId { get; set; }

    [ForeignKey(nameof(FeedbackId))]
    public UserFeedback? Feedback { get; set; }

    public int UserId { get; set; }

    [ForeignKey(nameof(UserId))]
    public MorabbiUser? User { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
