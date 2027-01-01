using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Application.Serialization;
using EducationalPlatform.Morabbi.Application.Utilities;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

public class DailyReportService : IDailyReportService
{
    private readonly AppDbContext _db;
    private readonly INotificationService _notificationService;
    private readonly INehzatHubClient _nehzatHub;
    private readonly IPointsService _pointsService;

    public DailyReportService(AppDbContext db, INotificationService notificationService, INehzatHubClient nehzatHub, IPointsService pointsService)
    {
        _db = db;
        _notificationService = notificationService;
        _nehzatHub = nehzatHub;
        _pointsService = pointsService;
    }

    public async Task<DailyReport> CreateAsync(int instructorId, CreateDailyReportRequest request)
    {
        var instructor = await _db.Users.FindAsync(instructorId)
            ?? throw new KeyNotFoundException("Instructor not found");

        var branchId = request.BranchId ?? instructor.BranchId
            ?? throw new InvalidOperationException("شعبه مشخص نشده است.");

        var report = new DailyReport
        {
            InstructorId = instructorId,
            BranchId = branchId,
            Date = request.Date ?? DateTime.UtcNow,
            Subject = request.Subject,
            Summary = request.Summary,
            ReportPattern = request.ReportPattern,
            ReportStyle = request.ReportStyle,
            Content = request.Content ?? string.Empty,
            Recommendations = request.Recommendations,
            Audience = request.Audience,
            AttendeesCount = request.AttendeesCount ?? 0,
            QuranRefs = JsonList.Normalize(request.QuranRefs),
            HadithRefs = JsonList.Normalize(request.HadithRefs),
            Challenges = request.Challenges,
            Solutions = request.Solutions,
            PedagogicalNotes = request.PedagogicalNotes,
            TranscriptionSource = request.TranscriptionSource ?? "MANUAL",
            TranscriptionConfidence = request.TranscriptionConfidence,
            PlanType = request.PlanType ?? "daily",
            Approach = request.Approach,
            TraineeCount = request.TraineeCount ?? 0,
            StagePresentation = request.StagePresentation,
            StageThinking = request.StageThinking,
            StageDiscussion = request.StageDiscussion,
            StageReporting = request.StageReporting,
            GroupEndurance = request.GroupEndurance,
            GroupSemiSpeed = request.GroupSemiSpeed,
            GroupSpeed = request.GroupSpeed,
            EvaluationSelf = request.EvaluationSelf,
            Status = ValidStatus(request.Status) ?? "draft"
        };
        _db.DailyReports.Add(report);
        await _db.SaveChangesAsync();
        await _pointsService.AwardIfNewAsync(report.InstructorId, PointRules.ReportSaved, PointRules.ReportSavedAmount, $"ثبت گزارش: {report.Subject}", "report", report.Id);
        return report;
    }

    public async Task<DailyReport> UpdateAsync(int id, UpdateDailyReportRequest request, int editorId)
    {
        var report = await _db.DailyReports.FindAsync(id)
            ?? throw new KeyNotFoundException("Report not found");
        var wasApproved = report.Status == "APPROVED";

        // تاریخچه: قبل از اعمال، مقدار فیلدهای تغییرپذیر را آرشیو می‌کنیم.
        var changes = FieldDiff.Compute(
            ("Subject", "موضوع", report.Subject, request.Subject),
            ("Summary", "خلاصه", report.Summary, request.Summary),
            ("ReportPattern", "الگو", report.ReportPattern, request.ReportPattern),
            ("ReportStyle", "سبک", report.ReportStyle, request.ReportStyle),
            ("Content", "متن", report.Content, request.Content),
            ("Recommendations", "توصیه‌ها", report.Recommendations, request.Recommendations),
            ("Audience", "مخاطب", report.Audience, request.Audience),
            ("AttendeesCount", "تعداد حضار", report.AttendeesCount.ToString(), request.AttendeesCount?.ToString()),
            ("QuranRefs", "آیات", report.QuranRefs, request.QuranRefs is not null ? JsonList.Normalize(request.QuranRefs) : null),
            ("HadithRefs", "روایات", report.HadithRefs, request.HadithRefs is not null ? JsonList.Normalize(request.HadithRefs) : null),
            ("Challenges", "چالش‌ها", report.Challenges, request.Challenges),
            ("Solutions", "راه‌حل‌ها", report.Solutions, request.Solutions),
            ("PedagogicalNotes", "یادداشت‌های تربیتی", report.PedagogicalNotes, request.PedagogicalNotes),
            ("PlanType", "نوع برنامه", report.PlanType, request.PlanType),
            ("Approach", "رویکرد", report.Approach, request.Approach),
            ("TraineeCount", "تعداد متربیان", report.TraineeCount.ToString(), request.TraineeCount?.ToString()),
            ("StagePresentation", "ارائه", report.StagePresentation, request.StagePresentation),
            ("StageThinking", "تفکر", report.StageThinking, request.StageThinking),
            ("StageDiscussion", "گفتگو", report.StageDiscussion, request.StageDiscussion),
            ("StageReporting", "گزارش‌دهی", report.StageReporting, request.StageReporting),
            ("GroupEndurance", "استقامت گروه", report.GroupEndurance, request.GroupEndurance),
            ("GroupSemiSpeed", "نیم‌سرعت گروه", report.GroupSemiSpeed, request.GroupSemiSpeed),
            ("GroupSpeed", "سرعت گروه", report.GroupSpeed, request.GroupSpeed),
            ("EvaluationSelf", "خودارزیابی", report.EvaluationSelf, request.EvaluationSelf),
            ("Status", "وضعیت", report.Status, ValidStatus(request.Status))
        );

        ApplyUpdate(report, request);
        report.UpdatedAt = DateTime.UtcNow;

        if (changes.Count > 0)
        {
            var revision = new DocumentRevision
            {
                EntityType = "report",
                EntityId = report.Id,
                EditorId = editorId,
                Changes = FieldDiff.ToJson(changes),
                Summary = FieldDiff.Summarize(changes),
                CreatedAt = DateTime.UtcNow
            };
            _db.DocumentRevisions.Add(revision);
        }

        await _db.SaveChangesAsync();

        if (!wasApproved && report.Status == "APPROVED")
        {
            await _pointsService.AwardIfNewAsync(report.InstructorId, PointRules.ReportApproved, PointRules.ReportApprovedAmount, $"تأیید گزارش: {report.Subject}", "report", report.Id);
        }
        return report;
    }

    public async Task ReturnAsync(int id, int evaluatorId, string? comment)
    {
        var report = await _db.DailyReports.FindAsync(id)
            ?? throw new KeyNotFoundException("Report not found");
        report.Status = "RETURNED";
        report.EvaluatorId = evaluatorId;
        report.EvaluatedAt = DateTime.UtcNow;
        if (comment is not null)
        {
            report.EvaluationResult = comment;
        }
        report.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        var body = comment ?? "گزارش شما توسط ارزیاب بازمگردانده شد.";
        await _notificationService.CreateAsync(
            report.InstructorId, "report_returned",
            "گزارش شما بازمگشت", body);

        var instructor = await _db.Users.FindAsync(report.InstructorId);
        if (instructor is not null)
        {
            await _nehzatHub.NotifyAsync(instructor.Phone, "warning", "گزارش شما بازمگشت", body, "/coach");
        }
    }

    public async Task<List<DailyReport>> GetByInstructorAsync(int instructorId)
    {
        return await _db.DailyReports
            .Include(r => r.Branch)
            .Where(r => r.InstructorId == instructorId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();
    }

    public async Task<List<DailyReport>> GetByBranchAsync(int branchId)
    {
        return await _db.DailyReports
            .Include(r => r.Branch)
            .Include(r => r.Instructor)
            .Where(r => r.BranchId == branchId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();
    }

    public async Task<List<DailyReport>> GetAllAsync()
    {
        return await _db.DailyReports
            .Include(r => r.Branch)
            .Include(r => r.Instructor)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();
    }

    public async Task<DailyReport?> FindByIdAsync(int id)
    {
        return await _db.DailyReports
            .Include(r => r.Branch)
            .Include(r => r.Instructor)
            .FirstOrDefaultAsync(r => r.Id == id);
    }

    /// <summary>
    /// علامت «گزارش الگو» را می‌زند یا برمی‌دارند؛ با الگو شدن، نویسنده اعلان می‌گیرد.
    /// </summary>
    public async Task<DailyReport> ToggleModelAsync(int id, string? note, int actorId)
    {
        var report = await _db.DailyReports
            .Include(r => r.Instructor)
            .FirstOrDefaultAsync(r => r.Id == id)
            ?? throw new KeyNotFoundException("Report not found");

        report.IsModel = !report.IsModel;
        report.ModelNote = report.IsModel ? (string.IsNullOrWhiteSpace(note) ? null : note.Trim()) : null;
        report.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        if (report.IsModel)
        {
            await _notificationService.CreateAsync(report.InstructorId, "report_model",
                "گزارش شما به گنجینۀ الگوها پیوست",
                $"«{report.Subject}» به‌عنوان الگوی گزارش‌نویسی علامت خورد{(!string.IsNullOrEmpty(report.ModelNote) ? $" — {report.ModelNote}" : "")}. این الگو را فقط مدیران می‌بینند.");
        }
        return report;
    }

    public async Task<List<DailyReport>> GetModelsAsync()
    {
        return await _db.DailyReports
            .Include(r => r.Branch)
            .Include(r => r.Instructor)
            .Where(r => r.IsModel)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();
    }

    private static void ApplyUpdate(DailyReport report, UpdateDailyReportRequest r)
    {
        if (r.Subject is not null) report.Subject = r.Subject;
        if (r.Summary is not null) report.Summary = r.Summary;
        if (r.ReportPattern is not null) report.ReportPattern = r.ReportPattern;
        if (r.ReportStyle is not null) report.ReportStyle = r.ReportStyle;
        if (r.Content is not null) report.Content = r.Content;
        if (r.Recommendations is not null) report.Recommendations = r.Recommendations;
        if (r.Audience is not null) report.Audience = r.Audience;
        if (r.AttendeesCount.HasValue) report.AttendeesCount = r.AttendeesCount.Value;
        if (r.QuranRefs is not null) report.QuranRefs = JsonList.Normalize(r.QuranRefs);
        if (r.HadithRefs is not null) report.HadithRefs = JsonList.Normalize(r.HadithRefs);
        if (r.Challenges is not null) report.Challenges = r.Challenges;
        if (r.Solutions is not null) report.Solutions = r.Solutions;
        if (r.PedagogicalNotes is not null) report.PedagogicalNotes = r.PedagogicalNotes;
        if (r.PlanType is not null) report.PlanType = r.PlanType;
        if (r.Approach is not null) report.Approach = r.Approach;
        if (r.TraineeCount.HasValue) report.TraineeCount = r.TraineeCount.Value;
        if (r.StagePresentation is not null) report.StagePresentation = r.StagePresentation;
        if (r.StageThinking is not null) report.StageThinking = r.StageThinking;
        if (r.StageDiscussion is not null) report.StageDiscussion = r.StageDiscussion;
        if (r.StageReporting is not null) report.StageReporting = r.StageReporting;
        if (r.GroupEndurance is not null) report.GroupEndurance = r.GroupEndurance;
        if (r.GroupSemiSpeed is not null) report.GroupSemiSpeed = r.GroupSemiSpeed;
        if (r.GroupSpeed is not null) report.GroupSpeed = r.GroupSpeed;
        if (r.EvaluationSelf is not null) report.EvaluationSelf = r.EvaluationSelf;
        if (ValidStatus(r.Status) is string s) report.Status = s;
    }

    private static string? ValidStatus(string? status)
    {
        return status is "DRAFT" or "SUBMITTED" or "UNDER_REVIEW" or "APPROVED" or "RETURNED" ? status : null;
    }

    public async Task<List<DocumentRevision>> GetRevisionsAsync(int reportId)
    {
        return await _db.DocumentRevisions
            .Include(r => r.Editor)
            .Where(r => r.EntityType == "report" && r.EntityId == reportId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();
    }

    public async Task NotifyInstructorEditedAsync(int reportId, int editorId, string editorName, string subject)
    {
        var report = await _db.DailyReports.FindAsync(reportId);
        if (report is null) return;
        await _notificationService.CreateAsync(
            report.InstructorId, "report_edited",
            "گزارش شما ویرایش شد",
            $"«{subject}» به‌دست «{editorName}» ویرایش شد. تاریخچۀ تغییرات را در صفحهٔ گزارش ببینید.");
    }
}
