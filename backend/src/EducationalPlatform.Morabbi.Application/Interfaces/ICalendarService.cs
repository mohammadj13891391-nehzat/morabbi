using EducationalPlatform.Morabbi.Domain.Entities;

namespace EducationalPlatform.Morabbi.Application.Interfaces;

/// <summary>DTO برای مناسبت تقویم.</summary>
public record CalendarOccasionDto(
    int Id,
    string Title,
    string Category,
    string CalendarType,
    int Month,
    int Day,
    string? Description,
    int SortOrder
);

/// <summary>DTO برای رویداد تقویم.</summary>
public record CalendarEventDto(
    int Id,
    string Title,
    string EventType,
    string StartDate,
    string? EndDate,
    string? Location,
    int? OccasionId,
    string? OccasionTitle,
    int? BranchId,
    string? BranchName,
    int? OwnerId,
    string? OwnerName,
    string Status,
    string? TasksJson,
    string? Notes,
    DateTime CreatedAt,
    DateTime? Reminder5SentAt,
    DateTime? Reminder3SentAt
);

/// <summary>درخواست ایجاد رویداد.</summary>
public record CreateCalendarEventRequest(
    string Title,
    string EventType,
    string StartDate,
    string? EndDate,
    string? Location,
    int? OccasionId,
    int? BranchId,
    string? TasksJson,
    string? Notes
);

/// <summary>درخواست به‌روزرسانی رویداد (PATCH — null یعنی بدون تغییر).</summary>
public record UpdateCalendarEventRequest(
    string? Title,
    string? EventType,
    string? StartDate,
    string? EndDate,
    string? Location,
    int? OccasionId,
    int? BranchId,
    string? TasksJson,
    string? Notes
);

/// <summary>سرویس تقویم: مناسبت‌ها و رویدادها.</summary>
public interface ICalendarService
{
    /// <summary>لیست مناسبت‌ها (به تفکیک category).</summary>
    Task<List<CalendarOccasionDto>> GetOccasionsAsync(string? category = null);

    /// <summary>لیست رویدادهای یک ماه (یا بازه) — با فیلتر شعبه‌ای.</summary>
    Task<List<CalendarEventDto>> GetEventsAsync(
        string? from = null, string? to = null, string role = "", int[]? allowedBranchIds = null);

    /// <summary>رویداد‌های پیش‌نهادی (proposed) که نیاز به تأیید دارند.</summary>
    Task<List<CalendarEventDto>> GetProposedEventsAsync(string role = "", int[]? allowedBranchIds = null);

    /// <summary>یک رویداد.</summary>
    Task<CalendarEventDto?> GetEventAsync(int id);

    /// <summary>ایجاد رویداد — با status = proposed برای مربی، active برای مدیر.</summary>
    Task<CalendarEventDto?> CreateEventAsync(
        CreateCalendarEventRequest request, string role, int? userId, int[]? allowedBranchIds);

    /// <summary>به‌روزرسانی رویداد (userId = پیشنهادکننده برای مربی؛ null = بدون چک مالکیت).</summary>
    Task<CalendarEventDto?> UpdateEventAsync(
        int id, UpdateCalendarEventRequest request, string role, int? userId, int[]? allowedBranchIds);

    /// <summary>تأیید رویداد پیشنهادی (تغییر status به active).</summary>
    Task<CalendarEventDto?> ApproveEventAsync(int id, string role, int[]? allowedBranchIds);

    /// <summary>رد رویداد پیشنهادی (تغییر status به rejected).</summary>
    Task<CalendarEventDto?> RejectEventAsync(int id, string role, int[]? allowedBranchIds);

    /// <summary>حذف رویداد.</summary>
    Task<bool> DeleteEventAsync(int id, string role, int[]? allowedBranchIds);

    /// <summary>ارسال یادآوری‌های ۵ و ۳ روز قبل — برای Job پس‌زمینه.</summary>
    Task<int> SendRemindersAsync();
}