using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Application.Serialization;
using EducationalPlatform.Morabbi.Application.Utilities;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

public class LessonPlanService : ILessonPlanService
{
    private readonly AppDbContext _db;
    private readonly INotificationService _notificationService;
    private readonly IPointsService _pointsService;

    public LessonPlanService(AppDbContext db, INotificationService notificationService, IPointsService pointsService)
    {
        _db = db;
        _notificationService = notificationService;
        _pointsService = pointsService;
    }

    public async Task<LessonPlan> CreateAsync(int instructorId, CreateLessonPlanRequest request)
    {
        var instructor = await _db.Users.FindAsync(instructorId)
            ?? throw new KeyNotFoundException("Instructor not found");

        var branchId = request.BranchId ?? instructor.BranchId
            ?? throw new InvalidOperationException("شعبه مشخص نشده است.");

        var plan = new LessonPlan
        {
            InstructorId = instructorId,
            BranchId = branchId,
            Title = request.Title,
            Subject = request.Subject ?? string.Empty,
            Grade = request.Grade,
            SessionCount = request.SessionCount ?? 1,
            GeneralObjective = request.GeneralObjective,
            Objectives = JsonList.Normalize(request.Objectives),
            BehavioralObjectives = request.BehavioralObjectives,
            SubHeadings = request.SubHeadings,
            Prerequisites = request.Prerequisites,
            DiagnosticEvaluation = request.DiagnosticEvaluation,
            PreparationPhase = request.PreparationPhase,
            IntroductionPhase = request.IntroductionPhase,
            PresentationPhase = request.PresentationPhase,
            SummaryPhase = request.SummaryPhase,
            EvaluationPhase = request.EvaluationPhase,
            SupplementaryActivities = request.SupplementaryActivities,
            TeachingMethod = request.TeachingMethod,
            TeachingAids = request.TeachingAids,
            EvaluationQuestions = request.EvaluationQuestions,
            ContentOutline = request.ContentOutline,
            EvaluationMethod = request.EvaluationMethod,
            QuranRefs = JsonList.Normalize(request.QuranRefs),
            HadithRefs = JsonList.Normalize(request.HadithRefs),
            Sources = JsonList.Normalize(request.Sources),
            PlanType = request.PlanType ?? "biweekly",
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
        _db.LessonPlans.Add(plan);
        await _db.SaveChangesAsync();
        await _pointsService.AwardIfNewAsync(plan.InstructorId, PointRules.LessonSaved, PointRules.LessonSavedAmount, $"ثبت طرح درس: {plan.Title}", "lesson_plan", plan.Id);
        return plan;
    }

    public async Task<LessonPlan> UpdateAsync(int id, UpdateLessonPlanRequest request, int editorId)
    {
        var plan = await _db.LessonPlans.FindAsync(id)
            ?? throw new KeyNotFoundException("Lesson plan not found");
        var wasApproved = plan.Status == "APPROVED";

        // تاریخچه: قبل از اعمال، مقدار فیلدهای تغییرپذیر را آرشیو می‌کنیم.
        var changes = FieldDiff.Compute(
            ("Title", "عنوان", plan.Title, request.Title),
            ("Subject", "موضوع", plan.Subject, request.Subject),
            ("Grade", "پایه", plan.Grade, request.Grade),
            ("SessionCount", "تعداد جلسه", plan.SessionCount.ToString(), request.SessionCount?.ToString()),
            ("GeneralObjective", "هدف کلی", plan.GeneralObjective, request.GeneralObjective),
            ("Objectives", "اهداف", plan.Objectives, request.Objectives is not null ? JsonList.Normalize(request.Objectives) : null),
            ("BehavioralObjectives", "اهداف رفتاری", plan.BehavioralObjectives, request.BehavioralObjectives),
            ("SubHeadings", "زیرمباحث", plan.SubHeadings, request.SubHeadings),
            ("Prerequisites", "پیش‌نیازها", plan.Prerequisites, request.Prerequisites),
            ("DiagnosticEvaluation", "ارزیابی تشخیصی", plan.DiagnosticEvaluation, request.DiagnosticEvaluation),
            ("PreparationPhase", "تدوین", plan.PreparationPhase, request.PreparationPhase),
            ("IntroductionPhase", "ارائه", plan.IntroductionPhase, request.IntroductionPhase),
            ("PresentationPhase", "ارائه مطلب", plan.PresentationPhase, request.PresentationPhase),
            ("SummaryPhase", "جمع‌بندی", plan.SummaryPhase, request.SummaryPhase),
            ("EvaluationPhase", "ارزیابی", plan.EvaluationPhase, request.EvaluationPhase),
            ("SupplementaryActivities", "فعالیت‌های تکمیلی", plan.SupplementaryActivities, request.SupplementaryActivities),
            ("TeachingMethod", "روش تدریس", plan.TeachingMethod, request.TeachingMethod),
            ("TeachingAids", "وسایل تدریس", plan.TeachingAids, request.TeachingAids),
            ("EvaluationQuestions", "سؤالات ارزیابی", plan.EvaluationQuestions, request.EvaluationQuestions),
            ("ContentOutline", "سرفصل‌ها", plan.ContentOutline, request.ContentOutline),
            ("EvaluationMethod", "روش ارزیابی", plan.EvaluationMethod, request.EvaluationMethod),
            ("QuranRefs", "آیات", plan.QuranRefs, request.QuranRefs is not null ? JsonList.Normalize(request.QuranRefs) : null),
            ("HadithRefs", "روایات", plan.HadithRefs, request.HadithRefs is not null ? JsonList.Normalize(request.HadithRefs) : null),
            ("Sources", "منابع", plan.Sources, request.Sources is not null ? JsonList.Normalize(request.Sources) : null),
            ("PlanType", "نوع برنامه", plan.PlanType, request.PlanType),
            ("Approach", "رویکرد", plan.Approach, request.Approach),
            ("TraineeCount", "تعداد متربیان", plan.TraineeCount.ToString(), request.TraineeCount?.ToString()),
            ("StagePresentation", "ارائه", plan.StagePresentation, request.StagePresentation),
            ("StageThinking", "تفکر", plan.StageThinking, request.StageThinking),
            ("StageDiscussion", "گفتگو", plan.StageDiscussion, request.StageDiscussion),
            ("StageReporting", "گزارش‌دهی", plan.StageReporting, request.StageReporting),
            ("GroupEndurance", "استقامت گروه", plan.GroupEndurance, request.GroupEndurance),
            ("GroupSemiSpeed", "نیم‌سرعت گروه", plan.GroupSemiSpeed, request.GroupSemiSpeed),
            ("GroupSpeed", "سرعت گروه", plan.GroupSpeed, request.GroupSpeed),
            ("EvaluationSelf", "خودارزیابی", plan.EvaluationSelf, request.EvaluationSelf),
            ("Status", "وضعیت", plan.Status, ValidStatus(request.Status))
        );

        ApplyUpdate(plan, request);
        plan.UpdatedAt = DateTime.UtcNow;

        if (changes.Count > 0)
        {
            var revision = new DocumentRevision
            {
                EntityType = "lesson_plan",
                EntityId = plan.Id,
                EditorId = editorId,
                Changes = FieldDiff.ToJson(changes),
                Summary = FieldDiff.Summarize(changes),
                CreatedAt = DateTime.UtcNow
            };
            _db.DocumentRevisions.Add(revision);
        }

        await _db.SaveChangesAsync();

        if (!wasApproved && plan.Status == "APPROVED")
        {
            await _pointsService.AwardIfNewAsync(plan.InstructorId, PointRules.LessonApproved, PointRules.LessonApprovedAmount, $"تأیید طرح درس: {plan.Title}", "lesson_plan", plan.Id);
            // حلقۀ بسته: مربی از تأیید باخبر می‌شود (نه فقط امتیاز در سکوت)
            await _notificationService.CreateAsync(plan.InstructorId, "evaluation_done",
                "طرح درس شما تأیید شد", $"«{plan.Title}» مورد تأیید قرار گرفت. کارت در «روند امتیازهای من» به‌روز می‌شود.");
        }
        return plan;
    }

    public async Task ReturnAsync(int id, int evaluatorId, string? comment)
    {
        var plan = await _db.LessonPlans.FindAsync(id)
            ?? throw new KeyNotFoundException("Lesson plan not found");
        plan.Status = "RETURNED";
        plan.EvaluatorId = evaluatorId;
        plan.EvaluatedAt = DateTime.UtcNow;
        if (comment is not null)
        {
            plan.EvaluationResult = comment;
        }
        plan.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        await _notificationService.CreateAsync(
            plan.InstructorId, "plan_returned",
            "طرح درس شما بازمگشت",
            comment ?? "طرح درس شما توسط ارزیاب بازمگردانده شد.");
    }

    public async Task<List<LessonPlan>> GetByInstructorAsync(int instructorId)
    {
        return await _db.LessonPlans
            .Include(p => p.Branch)
            .Where(p => p.InstructorId == instructorId)
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();
    }

    public async Task<List<LessonPlan>> GetByBranchAsync(int branchId)
    {
        return await _db.LessonPlans
            .Include(p => p.Branch)
            .Include(p => p.Instructor)
            .Where(p => p.BranchId == branchId)
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();
    }

    public async Task<List<LessonPlan>> GetAllAsync()
    {
        return await _db.LessonPlans
            .Include(p => p.Branch)
            .Include(p => p.Instructor)
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();
    }

    public async Task<LessonPlan?> FindByIdAsync(int id)
    {
        return await _db.LessonPlans
            .Include(p => p.Branch)
            .Include(p => p.Instructor)
            .FirstOrDefaultAsync(p => p.Id == id);
    }

    /// <summary>
    /// علامت «طرح الگو» را می‌زند یا برمی‌دارند؛ با الگو شدن، نویسنده اعلان می‌گیرد.
    /// </summary>
    public async Task<LessonPlan> ToggleModelAsync(int id, string? note, int actorId)
    {
        var plan = await _db.LessonPlans
            .Include(p => p.Instructor)
            .FirstOrDefaultAsync(p => p.Id == id)
            ?? throw new KeyNotFoundException("Lesson plan not found");

        plan.IsModel = !plan.IsModel;
        plan.ModelNote = plan.IsModel ? (string.IsNullOrWhiteSpace(note) ? null : note.Trim()) : null;
        plan.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        if (plan.IsModel)
        {
            await _notificationService.CreateAsync(plan.InstructorId, "plan_model",
                "طرح شما به گنجینهٔ الگوها پیوست",
                $"«{plan.Title}» به‌عنوان الگو علامت خورد{(!string.IsNullOrEmpty(plan.ModelNote) ? $" — {plan.ModelNote}" : "")}. تجربهٔ شما الآن به دیگر مربیان هم منتقل می‌شود.");
        }
        return plan;
    }

    public async Task<List<LessonPlan>> GetModelsAsync()
    {
        return await _db.LessonPlans
            .Include(p => p.Branch)
            .Include(p => p.Instructor)
            .Where(p => p.IsModel)
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();
    }

    public async Task<List<DocumentRevision>> GetRevisionsAsync(int planId)
    {
        return await _db.DocumentRevisions
            .Include(r => r.Editor)
            .Where(r => r.EntityType == "lesson_plan" && r.EntityId == planId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();
    }

    public async Task NotifyInstructorEditedAsync(int planId, int editorId, string editorName, string title)
    {
        var plan = await _db.LessonPlans.FindAsync(planId);
        if (plan is null) return;
        await _notificationService.CreateAsync(
            plan.InstructorId, "lesson_plan_edited",
            "طرح درس شما ویرایش شد",
            $"«{title}» به‌دست «{editorName}» ویرایش شد. تاریخچۀ تغییرات را در صفحهٔ طرح درس ببینید.");
    }

    private static void ApplyUpdate(LessonPlan plan, UpdateLessonPlanRequest r)
    {
        if (r.Title is not null) plan.Title = r.Title;
        if (r.Subject is not null) plan.Subject = r.Subject;
        if (r.Grade is not null) plan.Grade = r.Grade;
        if (r.SessionCount.HasValue) plan.SessionCount = r.SessionCount.Value;
        if (r.GeneralObjective is not null) plan.GeneralObjective = r.GeneralObjective;
        if (r.Objectives is not null) plan.Objectives = JsonList.Normalize(r.Objectives);
        if (r.BehavioralObjectives is not null) plan.BehavioralObjectives = r.BehavioralObjectives;
        if (r.SubHeadings is not null) plan.SubHeadings = r.SubHeadings;
        if (r.Prerequisites is not null) plan.Prerequisites = r.Prerequisites;
        if (r.DiagnosticEvaluation is not null) plan.DiagnosticEvaluation = r.DiagnosticEvaluation;
        if (r.PreparationPhase is not null) plan.PreparationPhase = r.PreparationPhase;
        if (r.IntroductionPhase is not null) plan.IntroductionPhase = r.IntroductionPhase;
        if (r.PresentationPhase is not null) plan.PresentationPhase = r.PresentationPhase;
        if (r.SummaryPhase is not null) plan.SummaryPhase = r.SummaryPhase;
        if (r.EvaluationPhase is not null) plan.EvaluationPhase = r.EvaluationPhase;
        if (r.SupplementaryActivities is not null) plan.SupplementaryActivities = r.SupplementaryActivities;
        if (r.TeachingMethod is not null) plan.TeachingMethod = r.TeachingMethod;
        if (r.TeachingAids is not null) plan.TeachingAids = r.TeachingAids;
        if (r.EvaluationQuestions is not null) plan.EvaluationQuestions = r.EvaluationQuestions;
        if (r.ContentOutline is not null) plan.ContentOutline = r.ContentOutline;
        if (r.EvaluationMethod is not null) plan.EvaluationMethod = r.EvaluationMethod;
        if (r.QuranRefs is not null) plan.QuranRefs = JsonList.Normalize(r.QuranRefs);
        if (r.HadithRefs is not null) plan.HadithRefs = JsonList.Normalize(r.HadithRefs);
        if (r.Sources is not null) plan.Sources = JsonList.Normalize(r.Sources);
        if (r.PlanType is not null) plan.PlanType = r.PlanType;
        if (r.Approach is not null) plan.Approach = r.Approach;
        if (r.TraineeCount.HasValue) plan.TraineeCount = r.TraineeCount.Value;
        if (r.StagePresentation is not null) plan.StagePresentation = r.StagePresentation;
        if (r.StageThinking is not null) plan.StageThinking = r.StageThinking;
        if (r.StageDiscussion is not null) plan.StageDiscussion = r.StageDiscussion;
        if (r.StageReporting is not null) plan.StageReporting = r.StageReporting;
        if (r.GroupEndurance is not null) plan.GroupEndurance = r.GroupEndurance;
        if (r.GroupSemiSpeed is not null) plan.GroupSemiSpeed = r.GroupSemiSpeed;
        if (r.GroupSpeed is not null) plan.GroupSpeed = r.GroupSpeed;
        if (r.EvaluationSelf is not null) plan.EvaluationSelf = r.EvaluationSelf;
        if (ValidStatus(r.Status) is string s) plan.Status = s;
    }

    private static string? ValidStatus(string? status)
    {
        return status is "DRAFT" or "SUBMITTED" or "UNDER_REVIEW" or "APPROVED" or "RETURNED" ? status : null;
    }
}
