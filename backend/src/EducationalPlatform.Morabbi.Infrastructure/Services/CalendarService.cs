using System.Globalization;
using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

/// <summary>
/// سرویس تقویم: مناسبت‌های ثابت (دینی/ملی/بین‌المللی) + رویدادهای برنامه‌ریزی تربیتی.
/// دسترسی‌ها: admin/manager = سراسری؛ branch_manager = شعبۀ خود (+تأیید/رد)؛ coach = خواندن + پیشنهاد.
/// </summary>
public class CalendarService : ICalendarService
{
    private readonly AppDbContext _db;
    private readonly INotificationService _notifications;
    private readonly IPushSubscriptionService _push;

    public CalendarService(AppDbContext db, INotificationService notifications, IPushSubscriptionService push)
    {
        _db = db;
        _notifications = notifications;
        _push = push;
    }

    private static bool IsAdminManager(string role) => role is RoleNames.Admin or RoleNames.Manager;
    private static bool IsBranchAdmin(string role) => RoleNames.BranchAdmins.Contains(role);
    private static bool IsCoachLike(string role) => RoleNames.CoachLike.Contains(role);

    // ---- مناسبت‌ها ----

    public async Task<List<CalendarOccasionDto>> GetOccasionsAsync(string? category = null)
    {
        System.Linq.IQueryable<CalendarOccasion> q = _db.CalendarOccasions.AsNoTracking().OrderBy(e => e.SortOrder).ThenBy(e => e.Month);
        if (!string.IsNullOrWhiteSpace(category)) q = q.Where(e => e.Category == category);
        return await q.Select(e => new CalendarOccasionDto(
            e.Id, e.Title, e.Category, e.CalendarType, e.Month, e.Day, e.Description, e.SortOrder)).ToListAsync();
    }

    // ---- رویدادها ----

    public async Task<List<CalendarEventDto>> GetEventsAsync(
        string? from = null, string? to = null, string role = "", int[]? allowedBranchIds = null)
    {
        var q = _db.CalendarEvents.AsNoTracking().AsQueryable();

        // فیلتر تاریخ: همپوشانی بازهٔ رویداد با بازهٔ پرس‌وجو (ISO = مقایسۀ رشته‌ای معتبر است).
        // رویداد چندروزه/چندماهه در هر ماهی که در آن فعال است نمایش داده می‌شود.
        if (!string.IsNullOrWhiteSpace(to)) q = q.Where(e => e.StartDate.CompareTo(to!) <= 0);
        if (!string.IsNullOrWhiteSpace(from)) q = q.Where(e => e.EndDate == null || e.EndDate.CompareTo(from!) >= 0);

        // فیلتر شعبه‌ای: null = سراسری (admin/manager)، خالی = هیچ، وگرنه فهرست.
        if (allowedBranchIds is not null)
        {
            if (allowedBranchIds.Length == 0)
            {
                return new List<CalendarEventDto>();
            }
            // رویداد «سراسری» (BranchId=null) هم برای مدیران شعبه دیده می‌شود.
            q = q.Where(e => e.BranchId == null || allowedBranchIds.Contains(e.BranchId!.Value));
        }

        var list = await q
            .OrderBy(e => e.StartDate).ThenByDescending(e => e.CreatedAt)
            .ToListAsync();
        return await MapToDtosAsync(list);
    }

    public async Task<List<CalendarEventDto>> GetProposedEventsAsync(string role = "", int[]? allowedBranchIds = null)
    {
        var q = _db.CalendarEvents.AsNoTracking().Where(e => e.Status == "proposed").AsQueryable();
        if (allowedBranchIds is not null)
        {
            if (allowedBranchIds.Length == 0) return new List<CalendarEventDto>();
            q = q.Where(e => e.BranchId == null || allowedBranchIds.Contains(e.BranchId!.Value));
        }
        var list = await q.OrderBy(e => e.CreatedAt).ToListAsync();
        return await MapToDtosAsync(list);
    }

    public async Task<CalendarEventDto?> GetEventAsync(int id)
    {
        var e = await _db.CalendarEvents.AsNoTracking().FirstOrDefaultAsync(e => e.Id == id);
        if (e is null) return null;
        var dtos = await MapToDtosAsync(new List<CalendarEvent> { e });
        return dtos.FirstOrDefault();
    }

    public async Task<CalendarEventDto?> CreateEventAsync(
        CreateCalendarEventRequest request, string role, int? userId, int[]? allowedBranchIds)
    {
        if (string.IsNullOrWhiteSpace(request.Title) || string.IsNullOrWhiteSpace(request.StartDate))
            return null;

        // مربی‌خانواده فقط می‌تواند رویداد «پیشنهادی» بسازد؛ مدیران/مسئولین شعبه رویداد فعال.
        var status = IsCoachLike(role) ? "proposed" : "active";

        // مدیران سراسری هر شعبه/سراسری را می‌توانند؛ مدیران شعبه فقط شعبه‌های خودشان؛ مربی فقط شعبۀ خود.
        int? branchId = request.BranchId;
        if (allowedBranchIds is not null)
        {
            if (branchId is null && allowedBranchIds.Length == 1) branchId = allowedBranchIds[0];
            if (branchId is not null && !allowedBranchIds.Contains(branchId.Value))
                return null; // خارج از دامنۀ کاربر
        }

        var ev = new CalendarEvent
        {
            Title = request.Title.Trim(),
            EventType = string.IsNullOrWhiteSpace(request.EventType) ? "other" : request.EventType.Trim(),
            StartDate = NormalizeDate(request.StartDate),
            EndDate = string.IsNullOrWhiteSpace(request.EndDate) ? null : NormalizeDate(request.EndDate),
            Location = string.IsNullOrWhiteSpace(request.Location) ? null : request.Location.Trim(),
            OccasionId = request.OccasionId,
            BranchId = branchId,
            OwnerId = userId,
            Status = status,
            TasksJson = string.IsNullOrWhiteSpace(request.TasksJson) ? null : request.TasksJson,
            Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim()
        };

        _db.CalendarEvents.Add(ev);
        await _db.SaveChangesAsync();
        return await GetEventAsync(ev.Id);
    }

    public async Task<CalendarEventDto?> UpdateEventAsync(
        int id, UpdateCalendarEventRequest request, string role, int? userId, int[]? allowedBranchIds)
    {
        var ev = await _db.CalendarEvents.FirstOrDefaultAsync(e => e.Id == id);
        if (ev is null) return null;

        // مربی‌خانواده فقط رویدادهای «پیشنهادی» خودش را می‌تواند ویرایش کند.
        if (IsCoachLike(role))
        {
            if (ev.Status != "proposed" || ev.OwnerId != userId) return null;
        }
        else if (!IsBranchAdmin(role) && !IsAdminManager(role))
        {
            return null;
        }
        else if (allowedBranchIds is not null && ev.BranchId is not null
                 && !allowedBranchIds.Contains(ev.BranchId.Value))
        {
            return null;
        }

        if (!string.IsNullOrWhiteSpace(request.Title)) ev.Title = request.Title.Trim();
        if (!string.IsNullOrWhiteSpace(request.EventType)) ev.EventType = request.EventType.Trim();
        if (!string.IsNullOrWhiteSpace(request.StartDate)) ev.StartDate = NormalizeDate(request.StartDate);
        if (!string.IsNullOrWhiteSpace(request.EndDate)) ev.EndDate = NormalizeDate(request.EndDate);
        if (request.Location is not null) ev.Location = string.IsNullOrWhiteSpace(request.Location) ? null : request.Location.Trim();
        if (request.OccasionId.HasValue) ev.OccasionId = request.OccasionId;
        if (request.BranchId.HasValue)
        {
            if (allowedBranchIds is null || allowedBranchIds.Contains(request.BranchId.Value))
                ev.BranchId = request.BranchId;
        }
        if (request.TasksJson is not null) ev.TasksJson = string.IsNullOrWhiteSpace(request.TasksJson) ? null : request.TasksJson;
        if (request.Notes is not null) ev.Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim();
        ev.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        return await GetEventAsync(id);
    }

    public async Task<CalendarEventDto?> ApproveEventAsync(int id, string role, int[]? allowedBranchIds)
    {
        return await SetStatusAsync(id, "active", role, allowedBranchIds);
    }

    public async Task<CalendarEventDto?> RejectEventAsync(int id, string role, int[]? allowedBranchIds)
    {
        return await SetStatusAsync(id, "rejected", role, allowedBranchIds);
    }

    private async Task<CalendarEventDto?> SetStatusAsync(int id, string status, string role, int[]? allowedBranchIds)
    {
        // فقط مدیر سراسری یا مدیر شعبه (در دامنۀ خود) می‌تواند تأیید/رد کند.
        if (!IsAdminManager(role) && !IsBranchAdmin(role)) return null;

        var ev = await _db.CalendarEvents.FirstOrDefaultAsync(e => e.Id == id);
        if (ev is null) return null;
        if (allowedBranchIds is not null && ev.BranchId is not null
            && !allowedBranchIds.Contains(ev.BranchId.Value))
            return null;

        ev.Status = status;
        ev.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        // به پیشنهادکننده (مربی) اطلاع‌رسانی می‌شود.
        if (ev.OwnerId is int owner && owner > 0)
        {
            await _notifications.CreateAsync(owner,
                status == "active" ? "calendar.approved" : "calendar.rejected",
                status == "active" ? "رویداد تقویم شما تأیید شد" : "رویداد تقویم شما رد شد",
                $"«{ev.Title}» — {ev.StartDate}");
        }
        return await GetEventAsync(id);
    }

    public async Task<bool> DeleteEventAsync(int id, string role, int[]? allowedBranchIds)
    {
        var ev = await _db.CalendarEvents.FirstOrDefaultAsync(e => e.Id == id);
        if (ev is null) return false;

        bool canDelete = IsAdminManager(role)
            || (IsBranchAdmin(role) && (ev.BranchId is null ||
                (allowedBranchIds is null || allowedBranchIds.Contains(ev.BranchId.Value))));

        if (!canDelete) return false;
        _db.CalendarEvents.Remove(ev);
        await _db.SaveChangesAsync();
        return true;
    }

    // ---- یادآوری‌ها (Job) ----

    /// <summary>
    /// یادآوری رویدادهایی که ۵ یا ۳ روز تا شروع‌شان مانده. به مالک رویداد
    /// (و اگر در شعبه باشد، مدیر آن شعبه) Web Push + درون‌اپ می‌رود.
    /// </summary>
    public async Task<int> SendRemindersAsync()
    {
        var today = DateTime.Today;
        var from = today.AddDays(3).ToString("yyyy-MM-dd");
        var to = today.AddDays(5).ToString("yyyy-MM-dd");

        var events = await _db.CalendarEvents
            .Where(e => e.Status == "active"
                        && e.StartDate.CompareTo(from) >= 0
                        && e.StartDate.CompareTo(to) <= 0)
            .Include(e => e.Occasion)
            .ToListAsync();

        int sent = 0;
        foreach (var ev in events)
        {
            if (!DateTime.TryParse(ev.StartDate, out var start)) continue;
            var days = (start.Date - today).Days;

            var send5 = days == 5 && ev.Reminder5SentAt is null;
            var send3 = days == 3 && ev.Reminder3SentAt is null;
            if (!send5 && !send3) continue;

            var daysText = days == 5 ? "۵" : "۳";
            var title = $"یادآوری: {ev.Title}";
            var body = $"{ev.Title} — {daysText} روز مانده ({JalaliDate(ev.StartDate)})";

            var recipients = new List<int>();
            if (ev.OwnerId is int o && o > 0) recipients.Add(o);
            if (ev.BranchId is int b)
            {
                var managers = await _db.Users
                    .Where(u => u.BranchId == b && (u.Role == RoleNames.BranchManager || u.Role == RoleNames.BranchExecManager))
                    .Select(u => u.Id).ToListAsync();
                recipients.AddRange(managers);
            }

            foreach (var uid in recipients.Distinct())
            {
                await _notifications.CreateAsync(uid, "calendar.reminder", title, body);
                try { sent += await _push.SendToUserAsync(uid, "calendar.reminder", title, body); }
                catch { /* push ممکن است غیرفعال باشد؛ نباید چرخه را متوقف کند */ }
            }

            if (send5) ev.Reminder5SentAt = DateTime.UtcNow;
            if (send3) ev.Reminder3SentAt = DateTime.UtcNow;
        }

        if (sent > 0 || events.Any(e => e.Reminder5SentAt is not null || e.Reminder3SentAt is not null))
            await _db.SaveChangesAsync();
        return sent;
    }

    // ---- ابزارها ----

    private static string NormalizeDate(string iso)
    {
        // فقط بخش تاریخ yyyy-MM-dd را نگه می‌داریم.
        var m = System.Text.RegularExpressions.Regex.Match(iso, @"^\d{4}-\d{2}-\d{2}");
        return m.Success ? m.Value : iso;
    }

    /// <summary>تبدیل تاریخ ISO به نمایش جلالی برای متن پیام (استفاده از تقویم رسمی .NET).</summary>
    private static string JalaliDate(string iso)
    {
        try
        {
            var d = DateTime.Parse(iso, CultureInfo.InvariantCulture);
            var jalali = new System.Globalization.PersianCalendar();
            return $"{jalali.GetDayOfMonth(d)} {GetJalaliMonthName(jalali.GetMonth(d))} {jalali.GetYear(d)}";
        }
        catch { return iso; }
    }

    private static string GetJalaliMonthName(int m) => m switch
    {
        1 => "فروردین", 2 => "اردیبهشت", 3 => "خرداد", 4 => "تیر", 5 => "مرداد", 6 => "شهریور",
        7 => "مهر", 8 => "آبان", 9 => "آذر", 10 => "دی", 11 => "بهمن", 12 => "اسفند",
        _ => string.Empty
    };

    private async Task<List<CalendarEventDto>> MapToDtosAsync(List<CalendarEvent> events)
    {
        if (events.Count == 0) return new List<CalendarEventDto>();
        var ids = events.Select(e => e.Id).ToList();
        var mapped = await _db.CalendarEvents
            .AsNoTracking()
            .Where(e => ids.Contains(e.Id))
            .Include(e => e.Occasion).Include(e => e.Branch).Include(e => e.Owner)
            .ToDictionaryAsync(e => e.Id);

        return events.Select(e =>
        {
            mapped.TryGetValue(e.Id, out var full);
            return new CalendarEventDto(
                e.Id, e.Title, e.EventType, e.StartDate, e.EndDate, e.Location,
                e.OccasionId, full?.Occasion?.Title,
                e.BranchId, full?.Branch?.Name,
                e.OwnerId, full?.Owner?.Name,
                e.Status, e.TasksJson, e.Notes, e.CreatedAt,
                e.Reminder5SentAt, e.Reminder3SentAt);
        }).ToList();
    }
}