using EducationalPlatform.Morabbi.Application.DTOs;

namespace EducationalPlatform.Morabbi.Application.Interfaces;

public interface IFeedbackService
{
    Task<FeedbackItemDto> CreateAsync(int? userId, CreateFeedbackRequest request);

    /// <summary>بازخوردهای خود کاربر.</summary>
    Task<List<FeedbackItemDto>> GetMineAsync(int userId);

    /// <summary>ویرایش متن بازخورد توسط صاحب آن (تا زمانی که بسته نشده باشد).</summary>
    Task<FeedbackItemDto> EditMyAsync(int id, int userId, string message);

    /// <summary>بازخوردهای در جریان (همهٔ کاربران) برای رأی دادن.</summary>
    Task<List<FeedbackItemDto>> GetCommunityAsync(int userId);

    /// <summary>صف تریاژ مدیر با فیلتر و شمارنده.</summary>
    Task<FeedbackListResult> ListAsync(FeedbackListQuery query, int currentUserId);

    Task<FeedbackItemDto> UpdateAsync(int id, UpdateFeedbackRequest request, string adminName);

    /// <summary>رأی دادن یا پس گرفتن رأی («من هم این را می‌خواهم»).</summary>
    Task<FeedbackVoteResult> ToggleVoteAsync(int feedbackId, int userId);

    Task<FeedbackStatsDto> StatsAsync();

    /// <summary>خلاصهٔ هفتگی (۷ روز اخیر) برای کارت مدیر.</summary>
    Task<FeedbackDigestDto> DigestAsync();

    /// <summary>ارسال خلاصه به مدیران/مسئولین (اعلان درون‌برنامه‌ای).</summary>
    Task<FeedbackDigestSendResult> SendDigestAsync();

    /// <summary>ارسال خودکار هفتگی: اگر از آخرین ارسال بیش از ۷ روز گذشته و فعالیتی بوده باشد.</summary>
    Task<bool> TrySendWeeklyDigestAsync();

    /// <summary>تعداد پاسخ‌های دیده‌نشدهٔ مدیر روی بازخوردهای من (برای نشان روی دکمه).</summary>
    Task<int> GetUnreadCountAsync(int userId);

    /// <summary>همهٔ پاسخ‌های من را دیده‌شده علامت می‌زند.</summary>
    Task<int> MarkSeenAsync(int userId);

    /// <summary>ثبت مسیر نسبی تصویر پیوست (پس از ذخیرهٔ فایل در کنترلر).</summary>
    Task<FeedbackItemDto> SetScreenshotAsync(int id, int userId, string relativePath);

    /// <summary>مسیر فایل تصویر در صورت مجاز بودن درخواست‌کننده (صاحب بازخورد یا مدیر).</summary>
    Task<string?> GetScreenshotPathAsync(int id, int requesterId, bool isAdmin);
}
