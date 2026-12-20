using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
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

    public async Task<TrainingReportDigestDto> GetDigestAsync(string period, int? branchId, string actorRole, int? actorBranchId)
    {
        var p = NormalizePeriod(period);
        var (from, to, label) = ResolvePeriod(p);

        // مسئول شعبه فقط شعبهٔ خودش
        int? scopeBranchId = branchId;
        string scopeLabel = "همهٔ شعب";
        if (actorRole == RoleNames.BranchManager)
        {
            scopeBranchId = actorBranchId ?? branchId;
        }

        string? branchName = null;
        if (scopeBranchId is not null)
        {
            var branch = await _db.Branches.AsNoTracking().FirstOrDefaultAsync(b => b.Id == scopeBranchId.Value);
            branchName = branch?.Name;
            scopeLabel = branchName is null ? $"شعبه {scopeBranchId}" : $"شعبه {branchName}";
            if (branch is null && actorRole == RoleNames.BranchManager)
            {
                // شعبهٔ نامعتبر/نامشخص => محدودهٔ خالی
                scopeBranchId = actorBranchId ?? -1;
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

        if (scopeBranchId is not null)
        {
            reportQuery = reportQuery.Where(r => r.BranchId == scopeBranchId.Value);
            planQuery = planQuery.Where(pn => pn.BranchId == scopeBranchId.Value);
            coachQuery = coachQuery.Where(u => u.BranchId == scopeBranchId.Value);
            recognitionQuery = recognitionQuery.Where(r => r.BranchId == scopeBranchId.Value);

            var instructorIds = _db.Users.AsNoTracking()
                .Where(u => u.BranchId == scopeBranchId.Value)
                .Select(u => u.Id);
            sessionQuery = sessionQuery.Where(s => instructorIds.Contains(s.InstructorId));

            var branchReportIds = _db.DailyReports.AsNoTracking()
                .Where(r => r.BranchId == scopeBranchId.Value)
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
        if (scopeBranchId is null)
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
        lastSentQuery = scopeBranchId is null
            ? lastSentQuery.Where(n => n.Body == null || !n.Body.Contains("[branch:"))
            : lastSentQuery.Where(n => n.Body != null && n.Body.Contains($"[branch:{scopeBranchId}]"));
        var lastSentAt = await lastSentQuery.MaxAsync(n => (DateTime?)n.CreatedAt);

        return new TrainingReportDigestDto(
            p, label, from, to, scopeLabel, scopeBranchId, branchName,
            reportsCount, reportsSubmitted, activeCoaches,
            lessonPlansCount, lessonPlansApproved,
            sessionsHeld, attendancePresent, attendanceTotal, attendanceRate,
            evaluationsCount, avgEvaluationScore,
            recognitionsCount,
            DateTime.UtcNow, lastSentAt);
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

        // مسئولین شعبه: گزارش شعبهٔ خودشان
        var branchManagers = await _db.Users.AsNoTracking()
            .Where(u => u.Active && u.BranchId != null
                && (u.Role == RoleNames.BranchManager
                    || (u.SecondRoleStatus == RoleNames.Approved && u.SecondRole == RoleNames.BranchManager)
                    || u.Roles.Any(r => r.Status == RoleNames.Approved && r.Role == RoleNames.BranchManager)))
            .Select(u => new { u.Id, u.BranchId })
            .ToListAsync();

        foreach (var bm in branchManagers)
        {
            var digest = await GetDigestAsync(p, bm.BranchId, RoleNames.BranchManager, bm.BranchId);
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
        => $"{{\"period\":\"{d.Period}\",\"branchId\":{(d.BranchId?.ToString() ?? "null")}}}";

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
