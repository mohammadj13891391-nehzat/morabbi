using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

/// <summary>
/// بازخورد کاربران: ثبت، تریاژ مدیر (دسته/وضعیت/اولویت/یادداشت)، رأی‌گیری
/// «من هم این را می‌خواهم»، حلقۀ بستن (اعلان به صاحب بازخورد و رأی‌دهندگان) و گزارش آماری.
/// </summary>
public class FeedbackService : IFeedbackService
{
    public static readonly string[] Categories = { "bug", "idea", "content", "ux", "other" };
    public static readonly string[] Statuses = { "new", "in_review", "planned", "resolved", "rejected" };
    public static readonly string[] Priorities = { "low", "normal", "high" };
    private static readonly string[] OpenStatuses = { "new", "in_review", "planned" };

    private readonly AppDbContext _db;
    private readonly INotificationService _notifications;
    private readonly IPointsService _points;

    public FeedbackService(AppDbContext db, INotificationService notifications, IPointsService points)
    {
        _db = db;
        _notifications = notifications;
        _points = points;
    }

    private static bool IsClosed(string status) => status is "resolved" or "rejected";

    public async Task<FeedbackItemDto> CreateAsync(int? userId, CreateFeedbackRequest request)
    {
        var message = request.Message?.Trim();
        if (string.IsNullOrWhiteSpace(message))
        {
            throw new InvalidOperationException("متن بازخورد نمی‌تواند خالی باشد.");
        }
        if (message.Length > 4000)
        {
            throw new InvalidOperationException("متن بازخورد حداکثر ۴۰۰۰ نویسه است.");
        }

        var category = Categories.Contains(request.Category) ? request.Category! : "other";
        var pageUrl = request.PageUrl?.Trim();
        if (pageUrl?.Length > 500)
        {
            pageUrl = pageUrl[..500];
        }
        var contact = request.Contact?.Trim();
        if (contact?.Length > 200)
        {
            contact = contact[..200];
        }

        var feedback = new UserFeedback
        {
            UserId = userId,
            Message = message,
            Category = category,
            PageUrl = string.IsNullOrWhiteSpace(pageUrl) ? null : pageUrl,
            Contact = string.IsNullOrWhiteSpace(contact) ? null : contact
        };
        _db.UserFeedbacks.Add(feedback);
        await _db.SaveChangesAsync();

        // مدیر سامانه در جریان بازخورد تازه قرار می‌گیرد.
        var adminIds = await _db.Users
            .Where(u => u.Role == RoleNames.Admin && u.Active)
            .Select(u => u.Id)
            .ToListAsync();
        foreach (var adminId in adminIds)
        {
            await _notifications.CreateAsync(adminId, "feedback_new", "بازخورد تازه ثبت شد",
                message.Length > 160 ? message[..160] + "…" : message,
                $"{{\"feedbackId\":{feedback.Id}}}");
        }

        return await GetDtoAsync(feedback.Id, userId ?? 0)
            ?? throw new InvalidOperationException("ثبت بازخورد ناموفق بود.");
    }

    public async Task<List<FeedbackItemDto>> GetMineAsync(int userId)
    {
        return await _db.UserFeedbacks.AsNoTracking()
            .Where(f => f.UserId == userId)
            .OrderByDescending(f => f.CreatedAt)
            .Select(Project(userId))
            .ToListAsync();
    }

    public async Task<FeedbackItemDto> EditMyAsync(int id, int userId, string message)
    {
        var feedback = await _db.UserFeedbacks.FirstOrDefaultAsync(f => f.Id == id && f.UserId == userId)
            ?? throw new KeyNotFoundException();

        if (IsClosed(feedback.Status))
        {
            throw new InvalidOperationException("بازخورد بسته (حل‌شده/ردشده) است؛ دیگر قابل ویرایش نیست.");
        }
        message = message?.Trim() ?? string.Empty;
        if (message.Length == 0)
        {
            throw new InvalidOperationException("متن بازخورد نمی‌تواند خالی باشد.");
        }
        if (message.Length > 4000)
        {
            throw new InvalidOperationException("متن بازخورد حداکثر ۴۰۰۰ نویسه است.");
        }

        feedback.Message = message;
        feedback.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return await GetDtoAsync(id, userId) ?? throw new KeyNotFoundException();
    }

    public async Task<List<FeedbackItemDto>> GetCommunityAsync(int userId)
    {
        var items = await _db.UserFeedbacks.AsNoTracking()
            .Where(f => OpenStatuses.Contains(f.Status))
            .OrderByDescending(f => f.Votes.Count)
            .ThenByDescending(f => f.CreatedAt)
            .Take(100)
            .Select(Project(userId))
            .ToListAsync();

        // در فهرست عمومی، هویت فرستنده نمایش داده نمی‌شود.
        return items.Select(i => i with { UserName = null, UserPhone = null, UserRole = null }).ToList();
    }

    public async Task<FeedbackListResult> ListAsync(FeedbackListQuery query, int currentUserId)
    {
        var q = _db.UserFeedbacks.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            q = q.Where(f => f.Status == query.Status);
        }
        if (!string.IsNullOrWhiteSpace(query.Category))
        {
            q = q.Where(f => f.Category == query.Category);
        }
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.Trim();
            q = q.Where(f => f.Message.Contains(s)
                || (f.AdminNote != null && f.AdminNote.Contains(s))
                || (f.User != null && (f.User.Name.Contains(s) || f.User.Phone.Contains(s))));
        }

        q = query.Sort == "votes"
            ? q.OrderByDescending(f => f.Votes.Count).ThenByDescending(f => f.CreatedAt)
            : q.OrderByDescending(f => f.CreatedAt);

        var total = await q.CountAsync();
        var page = Math.Max(1, query.Page);
        var size = Math.Clamp(query.PageSize, 1, 100);
        var items = await q.Skip((page - 1) * size).Take(size).Select(Project(currentUserId)).ToListAsync();

        return new FeedbackListResult(
            items,
            total,
            await _db.UserFeedbacks.CountAsync(f => f.Status == "new"),
            await _db.UserFeedbacks.CountAsync(f => f.Status == "in_review"),
            await _db.UserFeedbacks.CountAsync(f => f.Status == "planned"),
            await _db.UserFeedbacks.CountAsync(f => f.Status == "resolved"),
            await _db.UserFeedbacks.CountAsync(f => f.Status == "rejected"));
    }

    public async Task<FeedbackItemDto> UpdateAsync(int id, UpdateFeedbackRequest request, string adminName)
    {
        var feedback = await _db.UserFeedbacks.FirstOrDefaultAsync(f => f.Id == id)
            ?? throw new KeyNotFoundException();

        if (request.Status is not null && !Statuses.Contains(request.Status))
        {
            throw new InvalidOperationException("وضعیت بازخورد نامعتبر است.");
        }
        if (request.Priority is not null && !Priorities.Contains(request.Priority))
        {
            throw new InvalidOperationException("اولویت بازخورد نامعتبر است.");
        }
        if (request.AdminNote?.Length > 2000)
        {
            throw new InvalidOperationException("یادداشت مدیر حداکثر ۲۰۰۰ نویسه است.");
        }

        var oldStatus = feedback.Status;
        var wasClosed = IsClosed(oldStatus);

        if (request.Status is not null)
        {
            feedback.Status = request.Status;
        }
        if (request.Priority is not null)
        {
            feedback.Priority = request.Priority;
        }
        if (request.AdminNote is not null)
        {
            feedback.AdminNote = string.IsNullOrWhiteSpace(request.AdminNote) ? null : request.AdminNote.Trim();
        }
        if (request.IsHelpful is bool helpful)
        {
            feedback.IsHelpful = helpful;
        }

        feedback.UpdatedAt = DateTime.UtcNow;
        var isClosed = IsClosed(feedback.Status);
        if (isClosed)
        {
            feedback.ResolvedAt ??= DateTime.UtcNow;
            feedback.ResolvedBy = adminName;
        }
        else
        {
            // بازگشایی: داده‌های بستن پاک می‌شود.
            feedback.ResolvedAt = null;
            feedback.ResolvedBy = null;
        }

        await _db.SaveChangesAsync();

        // پاداش بازخورد مفید: فقط یک‌بار و فقط وقتی مدیر آن را مفید دانسته باشد.
        if (feedback.IsHelpful && !feedback.PointsAwarded && feedback.UserId is int authorId)
        {
            var awarded = await _points.AwardIfNewAsync(authorId, "بازخورد مفید", 5,
                "بابت بازخورد مفید شما به سامانه", "feedback", feedback.Id, adminName);
            if (awarded != 0)
            {
                feedback.PointsAwarded = true;
                await _db.SaveChangesAsync();
            }
        }

        // حلقۀ بستن: فقط در نخستین گذار به وضعیت بسته اعلان می‌فرستیم.
        if (!wasClosed && isClosed)
        {
            await NotifyClosedAsync(feedback);
        }

        return await GetDtoAsync(id, 0)
            ?? throw new KeyNotFoundException();
    }

    private async Task NotifyClosedAsync(UserFeedback feedback)
    {
        var resolved = feedback.Status == "resolved";
        var title = resolved ? "بازخورد شما انجام شد" : "بازخورد شما بررسی شد";
        var body = resolved
            ? "بازخوردی که ثبت کرده بودید بررسی و اعمال شد. ممنون از همراهی."
            : "بازخوردی که ثبت کرده بودید بررسی شد؛ در حال حاضر قابل اعمال نیست.";
        if (!string.IsNullOrWhiteSpace(feedback.AdminNote))
        {
            body += " یادداشت مدیر: " + feedback.AdminNote;
        }

        if (feedback.UserId is int authorId)
        {
            await _notifications.CreateAsync(authorId, "feedback_resolved", title, body,
                $"{{\"feedbackId\":{feedback.Id}}}");
        }

        // رأی‌دهندگانی که این خواسته را حمایت کرده‌اند هم در جریان قرار می‌گیرند.
        if (resolved)
        {
            var voterIds = await _db.FeedbackVotes
                .Where(v => v.FeedbackId == feedback.Id && v.UserId != feedback.UserId)
                .Select(v => v.UserId)
                .Distinct()
                .ToListAsync();
            foreach (var voterId in voterIds)
            {
                await _notifications.CreateAsync(voterId, "feedback_resolved",
                    "بازخوردی که حمایت کردید انجام شد",
                    "بازخوردی که به آن رأی داده بودید بررسی و اعمال شد.",
                    $"{{\"feedbackId\":{feedback.Id}}}");
            }
        }
    }

    public async Task<FeedbackVoteResult> ToggleVoteAsync(int feedbackId, int userId)
    {
        var feedback = await _db.UserFeedbacks.FirstOrDefaultAsync(f => f.Id == feedbackId)
            ?? throw new KeyNotFoundException();
        if (IsClosed(feedback.Status))
        {
            throw new InvalidOperationException("این بازخورد بسته شده و رأی‌گیری آن پایان یافته است.");
        }
        if (feedback.UserId == userId)
        {
            throw new InvalidOperationException("برای بازخورد خودتان رأی ثبت نمی‌شود.");
        }

        var existing = await _db.FeedbackVotes
            .FirstOrDefaultAsync(v => v.FeedbackId == feedbackId && v.UserId == userId);
        var voted = existing is null;
        if (existing is null)
        {
            _db.FeedbackVotes.Add(new FeedbackVote { FeedbackId = feedbackId, UserId = userId });
        }
        else
        {
            _db.FeedbackVotes.Remove(existing);
        }
        await _db.SaveChangesAsync();

        var count = await _db.FeedbackVotes.CountAsync(v => v.FeedbackId == feedbackId);
        return new FeedbackVoteResult(feedbackId, count, voted);
    }

    public async Task<FeedbackStatsDto> StatsAsync()
    {
        var total = await _db.UserFeedbacks.CountAsync();
        var open = await _db.UserFeedbacks.CountAsync(f => OpenStatuses.Contains(f.Status));

        var now = DateTime.UtcNow;
        var monthStart = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        var resolvedThisMonth = await _db.UserFeedbacks
            .CountAsync(f => f.Status == "resolved" && f.ResolvedAt != null && f.ResolvedAt >= monthStart);

        var resolved = await _db.UserFeedbacks
            .Where(f => f.Status == "resolved" && f.ResolvedAt != null)
            .Select(f => new { f.CreatedAt, ResolvedAt = f.ResolvedAt!.Value })
            .ToListAsync();
        var avgDays = resolved.Count == 0
            ? 0
            : Math.Round(resolved.Average(r => (r.ResolvedAt - r.CreatedAt).TotalDays), 1);
        var resolutionRate = total == 0 ? 0 : Math.Round(resolved.Count * 100.0 / total, 1);

        var byCategory = await _db.UserFeedbacks
            .GroupBy(f => f.Category)
            .Select(g => new FeedbackCategoryStat(
                g.Key,
                g.Count(),
                g.Count(f => OpenStatuses.Contains(f.Status))))
            .ToListAsync();

        var sixMonthsAgo = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc).AddMonths(-5);
        var recent = await _db.UserFeedbacks
            .Where(f => f.CreatedAt >= sixMonthsAgo
                || (f.ResolvedAt != null && f.ResolvedAt >= sixMonthsAgo))
            .Select(f => new { f.CreatedAt, f.ResolvedAt })
            .ToListAsync();

        var months = Enumerable.Range(0, 6)
            .Select(i => sixMonthsAgo.AddMonths(i))
            .Select(m => new FeedbackMonthStat(
                m.ToString("yyyy-MM"),
                recent.Count(r => r.CreatedAt.Year == m.Year && r.CreatedAt.Month == m.Month),
                recent.Count(r => r.ResolvedAt is { } done && done.Year == m.Year && done.Month == m.Month)))
            .ToList();

        return new FeedbackStatsDto(total, open, resolvedThisMonth, avgDays, resolutionRate, byCategory, months);
    }

    // ===== خلاصهٔ هفتگی =====

    public async Task<FeedbackDigestDto> DigestAsync()
    {
        var now = DateTime.UtcNow;
        var since = now.AddDays(-7);

        var newCount = await _db.UserFeedbacks.CountAsync(f => f.CreatedAt >= since);
        var resolvedCount = await _db.UserFeedbacks
            .CountAsync(f => f.Status == "resolved" && f.ResolvedAt != null && f.ResolvedAt >= since);
        var openCount = await _db.UserFeedbacks.CountAsync(f => OpenStatuses.Contains(f.Status));
        var votesCount = await _db.FeedbackVotes.CountAsync(v => v.CreatedAt >= since);

        var topOpen = await _db.UserFeedbacks.AsNoTracking()
            .Where(f => OpenStatuses.Contains(f.Status))
            .OrderByDescending(f => f.Votes.Count)
            .ThenByDescending(f => f.CreatedAt)
            .Take(5)
            .Select(Project(0))
            .ToListAsync();

        var byCategory = await _db.UserFeedbacks
            .Where(f => f.CreatedAt >= since)
            .GroupBy(f => f.Category)
            .Select(g => new FeedbackCategoryStat(
                g.Key,
                g.Count(),
                g.Count(f => OpenStatuses.Contains(f.Status))))
            .ToListAsync();

        var lastSentAt = await _db.Notifications
            .Where(n => n.Type == "feedback_digest")
            .MaxAsync(n => (DateTime?)n.CreatedAt);

        return new FeedbackDigestDto(since, newCount, resolvedCount, openCount, votesCount,
            topOpen, byCategory, lastSentAt);
    }

    public async Task<FeedbackDigestSendResult> SendDigestAsync()
    {
        var digest = await DigestAsync();
        var recipients = await _db.Users
            .Where(u => u.Active && (u.Role == RoleNames.Admin || u.Role == RoleNames.Manager
                || (u.SecondRoleStatus == RoleNames.Approved
                    && (u.SecondRole == RoleNames.Admin || u.SecondRole == RoleNames.Manager))
                || u.Roles.Any(r => r.Status == RoleNames.Approved
                    && (r.Role == RoleNames.Admin || r.Role == RoleNames.Manager))))
            .Select(u => u.Id)
            .ToListAsync();

        if (recipients.Count == 0)
        {
            return new FeedbackDigestSendResult(false, 0,
                "مدیر یا مسئول فعالی برای ارسال یافت نشد.", digest.LastSentAt);
        }

        var body = BuildDigestBody(digest);
        foreach (var userId in recipients)
        {
            await _notifications.CreateAsync(userId, "feedback_digest", "خلاصهٔ هفتگی بازخورد", body);
        }

        return new FeedbackDigestSendResult(true, recipients.Count,
            "خلاصهٔ هفتگی برای مدیران ارسال شد.", DateTime.UtcNow);
    }

    public async Task<bool> TrySendWeeklyDigestAsync()
    {
        var digest = await DigestAsync();
        if (digest.LastSentAt is { } last && last > DateTime.UtcNow.AddDays(-7))
        {
            return false;
        }
        if (digest.NewCount == 0 && digest.ResolvedCount == 0 && digest.VotesCount == 0 && digest.OpenCount == 0)
        {
            return false;
        }
        var result = await SendDigestAsync();
        return result.Sent;
    }

    // ===== نشان پاسخ تازه و پیوست تصویر =====

    public async Task<int> GetUnreadCountAsync(int userId)
    {
        var floor = DateTime.MinValue;
        return await _db.UserFeedbacks.CountAsync(f =>
            f.UserId == userId
            && (f.Status == "resolved" || f.Status == "rejected" || f.AdminNote != null)
            && (f.UpdatedAt ?? f.CreatedAt) > (f.UserSeenAt ?? floor));
    }

    public async Task<int> MarkSeenAsync(int userId)
    {
        var now = DateTime.UtcNow;
        var items = await _db.UserFeedbacks.Where(f => f.UserId == userId).ToListAsync();
        foreach (var f in items)
        {
            f.UserSeenAt = now;
        }
        if (items.Count > 0)
        {
            await _db.SaveChangesAsync();
        }
        return items.Count;
    }

    public async Task<FeedbackItemDto> SetScreenshotAsync(int id, int userId, string relativePath)
    {
        var feedback = await _db.UserFeedbacks.FirstOrDefaultAsync(f => f.Id == id && f.UserId == userId)
            ?? throw new KeyNotFoundException();
        feedback.ScreenshotPath = relativePath;
        feedback.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return await GetDtoAsync(id, userId) ?? throw new KeyNotFoundException();
    }

    public async Task<string?> GetScreenshotPathAsync(int id, int requesterId, bool isAdmin)
    {
        var feedback = await _db.UserFeedbacks.AsNoTracking().FirstOrDefaultAsync(f => f.Id == id);
        if (feedback?.ScreenshotPath is null)
        {
            return null;
        }
        if (!isAdmin && feedback.UserId != requesterId)
        {
            return null;
        }
        return feedback.ScreenshotPath;
    }

    private static readonly Dictionary<string, string> CategoryLabels = new()
    {
        ["bug"] = "مشکل فنی",
        ["idea"] = "ایده",
        ["content"] = "محتوا",
        ["ux"] = "تجربهٔ کاربری",
        ["other"] = "سایر"
    };

    private static string Cut(string text, int max) =>
        text.Length <= max ? text : text[..max] + "…";

    private static string BuildDigestBody(FeedbackDigestDto d)
    {
        var sb = new System.Text.StringBuilder();
        sb.AppendLine($"۷ روز اخیر: {d.NewCount} بازخورد تازه، {d.ResolvedCount} انجام‌شده، {d.VotesCount} رأی — {d.OpenCount} مورد باز.");
        if (d.ByCategory.Count > 0)
        {
            sb.AppendLine("دسته‌ها: " + string.Join("، ", d.ByCategory.Select(c =>
                $"{CategoryLabels.GetValueOrDefault(c.Category, c.Category)} ({c.Total})")));
        }
        if (d.TopOpen.Count > 0)
        {
            sb.AppendLine("پررأی‌ترین موارد باز:");
            var i = 1;
            foreach (var f in d.TopOpen)
            {
                sb.AppendLine($"{i++}. [{CategoryLabels.GetValueOrDefault(f.Category, f.Category)}] {Cut(f.Message, 80)} (▲{f.VotesCount})");
            }
        }
        sb.Append("برای تریاژ به صفحۀ بازخورد بروید.");
        return sb.ToString();
    }

    private async Task<FeedbackItemDto?> GetDtoAsync(int id, int currentUserId)
    {
        return await _db.UserFeedbacks.AsNoTracking()
            .Where(f => f.Id == id)
            .Select(Project(currentUserId))
            .FirstOrDefaultAsync();
    }

    /// <summary>پروجکشن مشترک بازخورد به DTO؛ currentUserId=0 یعنی «رأی من مهم نیست».</summary>
    private static System.Linq.Expressions.Expression<Func<UserFeedback, FeedbackItemDto>> Project(int currentUserId)
    {
        return f => new FeedbackItemDto(
            f.Id,
            f.UserId,
            f.User != null ? f.User.Name : null,
            f.User != null ? f.User.Phone : null,
            f.User != null ? f.User.Role : null,
            f.PageUrl,
            f.Contact,
            f.Category,
            f.Message,
            f.Status,
            f.Priority,
            f.AdminNote,
            f.IsHelpful,
            f.ScreenshotPath != null,
            f.Votes.Count,
            currentUserId != 0 && f.Votes.Any(v => v.UserId == currentUserId),
            currentUserId != 0 && f.UserId == currentUserId,
            f.CreatedAt,
            f.UpdatedAt,
            f.ResolvedAt,
            f.ResolvedBy);
    }
}
