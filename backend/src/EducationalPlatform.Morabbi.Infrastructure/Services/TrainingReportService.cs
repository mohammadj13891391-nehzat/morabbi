using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Filters;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

/// <summary>
/// گزارش آماری تربیتی دوره‌ای (هفتگی / دو هفتگی / ماهانه) برای مدیر و مسئول شعبه.
/// </summary>
public class TrainingReportService : ITrainingReportService
{
    private static readonly HashSet<string> AllowedPeriods = new(StringComparer.OrdinalIgnoreCase)
    {
        "week", "biweek", "month"
    };

    private readonly AppDbContext _db;
    private readonly INotificationService _notifications;

    public TrainingReportService(AppDbContext db, INotificationService notifications)
    {
        _db = db;
        _notifications = notifications;
    }

    public async Task<TrainingReportDigestDto> GetDigestAsync(string period, int[]? branchIds, string actorRole, int[]? actorBranchIds)
    {
        var p = NormalizePeriod(period);
        var (from, to, label) = ResolvePeriod(p);

        // مدیران شعبه فقط شعبه‌های خودشان (یک یا چند)
        int[]? scopeBranchIds = branchIds;
        string scopeLabel = "همهٔ شعب";
        if (RoleNames.BranchAdmins.Contains(actorRole))
        {
            scopeBranchIds = actorBranchIds ?? branchIds;
            if (scopeBranchIds is { Length: 0 })
            {
                // Empty-safe: مدیر شعبهٔ بی‌شعبه دادهٔ سراسری نمی‌بیند.
                scopeBranchIds = new[] { AccessScope.NoBranch };
            }
        }

        int? primaryBranchId = null;
        string? branchName = null;
        if (scopeBranchIds is { Length: > 0 })
        {
            primaryBranchId = scopeBranchIds[0];
            var names = await _db.Branches.AsNoTracking()
                .Where(b => scopeBranchIds.Contains(b.Id))
                .OrderBy(b => b.Id)
                .Select(b => b.Name)
                .ToListAsync();
            branchName = names.Count == 0 ? null
                : names.Count == 1 ? names[0]
                : string.Join(" + ", names);
            scopeLabel = branchName is null ? $"شعبه {primaryBranchId}" : $"شعبه {branchName}";
            if (names.Count == 0 && RoleNames.BranchAdmins.Contains(actorRole))
            {
                // شعبهٔ نامعتبر/نامشخص => محدودهٔ خالی
                scopeBranchIds = new[] { AccessScope.NoBranch };
                primaryBranchId = AccessScope.NoBranch;
            }
        }

        var reportQuery = _db.DailyReports.AsNoTracking().Where(r => r.CreatedAt >= from && r.CreatedAt < to);
        var planQuery = _db.LessonPlans.AsNoTracking().Where(pn => pn.CreatedAt >= from && pn.CreatedAt < to);
        var sessionQuery = _db.Sessions.AsNoTracking().Where(s => s.CreatedAt >= from && s.CreatedAt < to);
        var attendanceQuery = _db.Attendances.AsNoTracking().Where(a => a.CreatedAt >= from && a.CreatedAt < to);
        var evalQuery = _db.Evaluations.AsNoTracking().Where(e => e.CreatedAt >= from && e.CreatedAt < to);
        var recognitionQuery = _db.Recognitions.AsNoTracking().Where(r => r.CreatedAt >= from && r.CreatedAt < to);
        var coachQuery = _db.Users.AsNoTracking().Where(u =>
            u.Active && u.ApprovalStatus == RoleNames.Approved
            && (RoleNames.CoachLike.Contains(u.Role)
                || (u.SecondRoleStatus == RoleNames.Approved && u.SecondRole != null && RoleNames.CoachLike.Contains(u.SecondRole))
                || u.Roles.Any(r => r.Status == RoleNames.Approved && RoleNames.CoachLike.Contains(r.Role))));

        if (scopeBranchIds is { Length: > 0 })
        {
            reportQuery = reportQuery.Where(r => scopeBranchIds.Contains(r.BranchId));
            planQuery = planQuery.Where(pn => scopeBranchIds.Contains(pn.BranchId));
            coachQuery = coachQuery.Where(UserFilters.InBranches(scopeBranchIds));
            recognitionQuery = recognitionQuery.Where(r => r.BranchId != null && scopeBranchIds.Contains(r.BranchId.Value));

            var instructorIds = _db.Users.AsNoTracking()
                .Where(UserFilters.InBranches(scopeBranchIds))
                .Select(u => u.Id);
            sessionQuery = sessionQuery.Where(s => instructorIds.Contains(s.InstructorId));

            var branchReportIds = _db.DailyReports.AsNoTracking()
                .Where(r => scopeBranchIds.Contains(r.BranchId))
                .Select(r => r.Id);
            evalQuery = evalQuery.Where(e => instructorIds.Contains(e.EvaluatorId)
                || (e.TargetType == "report" && branchReportIds.Contains(e.TargetId)));
        }

        var reportsCount = await reportQuery.CountAsync();
        var reportsSubmitted = await reportQuery.CountAsync(r => r.Status != "DRAFT");

        var lessonPlansCount = await planQuery.CountAsync();
        var lessonPlansApproved = await planQuery.CountAsync(pn => pn.Status == "APPROVED");

        var sessionsHeld = await sessionQuery.CountAsync();

        // حضور و غیاب (رکورد حضور بدون شعبهٔ مستقیم؛ برای محدودهٔ شعبه فقط در گزارش کل محاسبه می‌شود)
        var attendanceTotal = 0;
        var attendancePresent = 0;
        if (scopeBranchIds is null)
        {
            attendanceTotal = await attendanceQuery.CountAsync();
            attendancePresent = await attendanceQuery.CountAsync(a => a.Status == "PRESENT");
        }
        var attendanceRate = attendanceTotal == 0 ? 0 : Math.Round(attendancePresent * 100d / attendanceTotal, 1);

        var evaluationsCount = await evalQuery.CountAsync();
        // میانگین امتیاز: از Score هر ارزیابی (در صورت عددی بودن)
        double? avgEvaluationScore = null;
        var scores = await evalQuery
            .Select(e => e.Scores)
            .ToListAsync();
        var numeric = new List<double>();
        foreach (var s in scores)
        {
            if (TryExtractAverageScore(s, out var v)) numeric.Add(v);
        }
        if (numeric.Count > 0) avgEvaluationScore = Math.Round(numeric.Average(), 1);

        var activeCoaches = await coachQuery.CountAsync();
        var recognitionsCount = await recognitionQuery.CountAsync();

        var notifType = NotificationType(p);
        var lastSentQuery = _db.Notifications.Where(n => n.Type == notifType);
        lastSentQuery = scopeBranchIds is null
            ? lastSentQuery.Where(n => n.Body == null || !n.Body.Contains("[branch:"))
            : lastSentQuery.Where(n => n.Body != null && n.Body.Contains($"[branch:{primaryBranchId}]"));
        var lastSentAt = await lastSentQuery.MaxAsync(n => (DateTime?)n.CreatedAt);

        return new TrainingReportDigestDto(
            p, label, from, to, scopeLabel, primaryBranchId, branchName,
            reportsCount, reportsSubmitted, activeCoaches,
            lessonPlansCount, lessonPlansApproved,
            sessionsHeld, attendancePresent, attendanceTotal, attendanceRate,
            evaluationsCount, avgEvaluationScore,
            recognitionsCount,
            DateTime.UtcNow, lastSentAt,
            scopeBranchIds);
    }

    public async Task<TrainingReportSendResult> SendDigestAsync(string period)
    {
        var p = NormalizePeriod(period);
        var recipients = 0;

        // مدیران/ادمین‌ها: گزارش کل
        var managerIds = await _db.Users
            .Where(u => u.Active && (u.Role == RoleNames.Admin || u.Role == RoleNames.Manager
                || (u.SecondRoleStatus == RoleNames.Approved
                    && (u.SecondRole == RoleNames.Admin || u.SecondRole == RoleNames.Manager))
                || u.Roles.Any(r => r.Status == RoleNames.Approved
                    && (r.Role == RoleNames.Admin || r.Role == RoleNames.Manager))))
            .Select(u => u.Id)
            .ToListAsync();

        if (managerIds.Count > 0)
        {
            var digest = await GetDigestAsync(p, null, RoleNames.Admin, null);
            var body = BuildBody(digest);
            foreach (var uid in managerIds)
            {
                await _notifications.CreateAsync(uid, NotificationType(p), Title(p), body, DataJson(digest));
                recipients++;
            }
        }

        // مدیران شعبه (مسئول شعبه + مدیر اجرایی): گزارش شعبه‌های خودشان (چندشعبگی)
        var branchAdmins = await _db.Users.AsNoTracking()
            .Where(u => u.Active
                && (u.Role == RoleNames.BranchManager || u.Role == RoleNames.BranchExecManager
                    || (u.SecondRoleStatus == RoleNames.Approved
                        && (u.SecondRole == RoleNames.BranchManager || u.SecondRole == RoleNames.BranchExecManager))
                    || u.Roles.Any(r => r.Status == RoleNames.Approved
                        && (r.Role == RoleNames.BranchManager || r.Role == RoleNames.BranchExecManager))))
            .Select(u => new { u.Id, u.BranchId })
            .ToListAsync();
        var branchAdminIds = branchAdmins.Select(b => b.Id).ToList();
        var extraBranches = await _db.UserBranches
            .Where(ub => branchAdminIds.Contains(ub.UserId))
            .Select(ub => new { ub.UserId, ub.BranchId })
            .ToListAsync();

        foreach (var bm in branchAdmins)
        {
            var ids = new List<int>();
            if (bm.BranchId is { } b) ids.Add(b);
            foreach (var eb in extraBranches.Where(e => e.UserId == bm.Id).Select(e => e.BranchId).Distinct())
            {
                ids.Add(eb);
            }
            if (ids.Count == 0) continue; // بی‌شعبه: گزارش نمی‌گیرد
            var digest = await GetDigestAsync(p, ids.ToArray(), RoleNames.BranchManager, ids.ToArray());
            var body = BuildBody(digest);
            await _notifications.CreateAsync(bm.Id, NotificationType(p), Title(p), body, DataJson(digest));
            recipients++;
        }

        if (recipients == 0)
            return new TrainingReportSendResult(false, 0, "گیرندهٔ فعالی برای ارسال گزارش یافت نشد.", null);

        return new TrainingReportSendResult(true, recipients, $"گزارش {Label(p)} برای {recipients} نفر ارسال شد.", DateTime.UtcNow);
    }

    public async Task<int> TrySendScheduledAsync()
    {
        var sent = 0;
        foreach (var p in new[] { "week", "biweek", "month" })
        {
            var days = Days(p);
            var last = await _db.Notifications
                .Where(n => n.Type == NotificationType(p))
                .MaxAsync(n => (DateTime?)n.CreatedAt);
            if (last is { } l && l > DateTime.UtcNow.AddDays(-days)) continue;

            var result = await SendDigestAsync(p);
            if (result.Sent) sent++;
        }
        return sent;
    }

    private static string NormalizePeriod(string? period)
    {
        var p = (period ?? "week").Trim().ToLowerInvariant();
        return AllowedPeriods.Contains(p) ? p : "week";
    }

    private static (DateTime from, DateTime to, string label) ResolvePeriod(string p)
    {
        var to = DateTime.UtcNow;
        var days = Days(p);
        var from = to.AddDays(-days);
        return (from, to, Label(p));
    }

    private static int Days(string p) => p switch { "biweek" => 14, "month" => 30, _ => 7 };
    private static string Label(string p) => p switch { "biweek" => "دو هفتگی", "month" => "ماهانه", _ => "هفتگی" };
    private static string NotificationType(string p) => $"training_report_{p}";
    private static string Title(string p) => $"گزارش آماری تربیتی ({Label(p)})";

    private static string BuildBody(TrainingReportDigestDto d)
    {
        var lines = new List<string>
        {
            $"بازه: {Label(d.Period)} ({d.From:yyyy-MM-dd} تا {d.To:yyyy-MM-dd})",
            $"محدوده: {d.ScopeLabel}",
            $"گزارش روزانه: {d.ReportsCount} (ثبت‌شده: {d.ReportsSubmittedCount})",
            $"طرح درس: {d.LessonPlansCount} (تأییدشده: {d.LessonPlansApprovedCount})",
            $"جلسات برگزارشده: {d.SessionsHeldCount}",
            $"حضور و غیاب: {d.AttendancePresentCount} از {d.AttendanceTotalCount} ({d.AttendanceRate}٪)",
            $"ارزیابی: {d.EvaluationsCount}" + (d.AverageEvaluationScore is null ? "" : $" (میانگین: {d.AverageEvaluationScore})"),
            $"مربیان فعال: {d.ActiveCoachesCount}",
            $"تشویق‌ها: {d.RecognitionsCount}"
        };
        // نشانگر شعبه برای فیلتر lastSentAt
        if (d.BranchId is not null) lines.Add($"[branch:{d.BranchId}]");
        return string.Join(" | ", lines);
    }

    private static string DataJson(TrainingReportDigestDto d)
    {
        var ids = d.BranchIds is null ? "null" : "[" + string.Join(",", d.BranchIds) + "]";
        return $"{{\"period\":\"{d.Period}\",\"branchId\":{(d.BranchId?.ToString() ?? "null")},\"branchIds\":{ids}}}";
    }

    private static bool TryExtractAverageScore(string? raw, out double value)
    {
        value = 0;
        if (string.IsNullOrWhiteSpace(raw)) return false;
        // حالت ساده: عدد مستقیم
        if (double.TryParse(raw.Trim(), System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out value))
            return true;
        // حالت JSON: جمع مقادیر عددی
        try
        {
            using var doc = System.Text.Json.JsonDocument.Parse(raw);
            if (doc.RootElement.ValueKind == System.Text.Json.JsonValueKind.Object)
            {
                var nums = new List<double>();
                foreach (var prop in doc.RootElement.EnumerateObject())
                {
                    if (prop.Value.ValueKind == System.Text.Json.JsonValueKind.Number && prop.Value.TryGetDouble(out var n))
                        nums.Add(n);
                    else if (prop.Value.ValueKind == System.Text.Json.JsonValueKind.Object
                        && prop.Value.TryGetProperty("score", out var sc) && sc.TryGetDouble(out var sv))
                        nums.Add(sv);
                }
                if (nums.Count > 0) { value = nums.Average(); return true; }
            }
        }
        catch { /* ignore */ }
        return false;
    }
}
