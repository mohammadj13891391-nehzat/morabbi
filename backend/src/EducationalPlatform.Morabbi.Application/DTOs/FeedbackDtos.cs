namespace EducationalPlatform.Morabbi.Application.DTOs;

/// <summary>ارسال بازخورد توسط کاربر (در صفحهٔ ورود بدون احراز هویت هم مجاز است).</summary>
public record CreateFeedbackRequest(string? Message, string? Category, string? PageUrl, string? Contact);

/// <summary>یک بازخورد در فهرست‌ها.</summary>
public record FeedbackItemDto(
    int Id,
    int? UserId,
    string? UserName,
    string? UserPhone,
    string? UserRole,
    string? PageUrl,
    string? Contact,
    string Category,
    string Message,
    string Status,
    string Priority,
    string? AdminNote,
    bool IsHelpful,
    bool HasScreenshot,
    int VotesCount,
    bool VotedByMe,
    bool IsMine,
    DateTime CreatedAt,
    DateTime? UpdatedAt,
    DateTime? ResolvedAt,
    string? ResolvedBy
);

public record FeedbackListQuery(
    string? Status,
    string? Category,
    string? Search,
    /// <summary>newest | votes</summary>
    string? Sort = "newest",
    int Page = 1,
    int PageSize = 25
);

public record FeedbackListResult(
    List<FeedbackItemDto> Items,
    int Total,
    int NewCount,
    int InReviewCount,
    int PlannedCount,
    int ResolvedCount,
    int RejectedCount
);

/// <summary>ویرایش توسط مدیر (فیلدهای null دست نمی‌خورند).</summary>
public record UpdateFeedbackRequest(string? Status, string? Priority, string? AdminNote, bool? IsHelpful);

/// <summary>ویرایش متن توسط صاحب بازخورد.</summary>
public record EditFeedbackRequest(string? Message);

public record FeedbackCategoryStat(string Category, int Total, int Open);

public record FeedbackMonthStat(string Month, int Received, int Resolved);

/// <summary>گزارش آماری بازخوردها برای کارت مدیر.</summary>
public record FeedbackStatsDto(
    int Total,
    int Open,
    int ResolvedThisMonth,
    double AverageResolutionDays,
    double ResolutionRate,
    List<FeedbackCategoryStat> ByCategory,
    List<FeedbackMonthStat> LastSixMonths
);

/// <summary>نتیجهٔ رأی دادن / پس گرفتن رأی.</summary>
public record FeedbackVoteResult(int FeedbackId, int VotesCount, bool Voted);

/// <summary>خلاصهٔ هفتگی بازخورد (۷ روز اخیر + موارد باز پررأی).</summary>
public record FeedbackDigestDto(
    DateTime Since,
    int NewCount,
    int ResolvedCount,
    int OpenCount,
    int VotesCount,
    List<FeedbackItemDto> TopOpen,
    List<FeedbackCategoryStat> ByCategory,
    DateTime? LastSentAt
);

public record FeedbackDigestSendResult(bool Sent, int Recipients, string Message, DateTime? SentAt);
