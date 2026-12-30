using System.Text.Json;
using System.Text.Json.Nodes;
using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Application.Serialization;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

public class EvaluationService : IEvaluationService
{
    private readonly AppDbContext _db;
    private readonly INotificationService _notificationService;
    private readonly INehzatHubClient _nehzatHub;
    private readonly IPointsService _pointsService;

    public EvaluationService(AppDbContext db, INotificationService notificationService, INehzatHubClient nehzatHub, IPointsService pointsService)
    {
        _db = db;
        _notificationService = notificationService;
        _nehzatHub = nehzatHub;
        _pointsService = pointsService;
    }

    // ===== Criteria CRUD =====

    public async Task<List<EvaluationCriteria>> GetCriteriaAsync(string? type)
    {
        var query = _db.EvaluationCriteria.Where(c => c.Active).AsQueryable();
        if (type is not null)
        {
            var normalized = type.Trim().ToUpperInvariant() == "LESSON_PLAN" ? "LESSON_PLAN" : "REPORT";
            query = query.Where(c => c.Type == normalized);
        }
        return await query.OrderBy(c => c.Id).ToListAsync();
    }

    public async Task<EvaluationCriteria> CreateCriterionAsync(int actorId, CreateEvaluationCriterionRequest request)
    {
        var actor = await _db.Users.FindAsync(actorId);
        var criterion = new EvaluationCriteria
        {
            Type = NormalizeType(request.Type),
            Title = request.Title.Trim(),
            Description = request.Description,
            Weight = Math.Clamp(request.Weight, 1, 10),
            RubricLevels = string.IsNullOrWhiteSpace(request.RubricLevels) ? "[\"عالی\",\"متوسط\",\"ضعیف\"]" : JsonList.Normalize(request.RubricLevels),
            Active = true,
            DefinedBy = actor?.Name
        };
        _db.EvaluationCriteria.Add(criterion);
        await _db.SaveChangesAsync();
        return criterion;
    }

    public async Task<EvaluationCriteria> UpdateCriterionAsync(int id, UpdateEvaluationCriterionRequest request)
    {
        var criterion = await _db.EvaluationCriteria.FindAsync(id)
            ?? throw new KeyNotFoundException("معیار یافت نشد.");
        if (request.Title is not null) criterion.Title = request.Title.Trim();
        if (request.Description is not null) criterion.Description = request.Description;
        if (request.Weight is not null) criterion.Weight = Math.Clamp(request.Weight.Value, 1, 10);
        if (request.RubricLevels is not null) criterion.RubricLevels = JsonList.Normalize(request.RubricLevels);
        if (request.Active is not null) criterion.Active = request.Active.Value;
        criterion.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return criterion;
    }

    public async Task DeleteCriterionAsync(int id)
    {
        var criterion = await _db.EvaluationCriteria.FindAsync(id)
            ?? throw new KeyNotFoundException("معیار یافت نشد.");
        criterion.Active = false;
        criterion.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
    }

    // ===== Evaluations =====

    /// <summary>سقف طول چک‌لیست (نویسه) — بیشتر از این، یعنی متن‌ها به «دیدگاه کلی» رفته‌اند.</summary>
    private const int MaxChecklistChars = 2000;

    /// <summary>
    /// چک‌لیست بازبینی ارزیاب را می‌سنجد. قرارداد (قرینۀ فرانت، core/utils/eval-review.ts):
    /// { "sections": { "title": bool, "summary": bool, "body": bool, "recommendations": bool },
    ///   "strengths": "...", "improvements": "..." }
    /// دادهٔ ساختگی نمی‌سازیم: یا معتبر است و ذخیره می‌شود، یا با پیام فارسی رد می‌شود.
    /// </summary>
    private static string? NormalizeChecklist(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        if (json.Length > MaxChecklistChars)
        {
            throw new ArgumentException($"چک‌لیست نباید بیشتر از {MaxChecklistChars} نویسه باشد.");
        }

        JsonNode? node;
        try
        {
            node = JsonNode.Parse(json);
        }
        catch (JsonException)
        {
            throw new ArgumentException("چک‌لیست باید یک شیء JSON معتبر باشد.");
        }

        if (node is not JsonObject obj)
        {
            throw new ArgumentException("چک‌لیست باید یک شیء JSON معتبر باشد.");
        }
        if (obj["sections"] is not null and not JsonObject)
        {
            throw new ArgumentException("بخش «sections» باید مجموعه‌ای از بله/خیرها باشد.");
        }
        foreach (var field in new[] { "strengths", "improvements" })
        {
            if (obj[field] is JsonValue value && !value.TryGetValue<string>(out _))
            {
                throw new ArgumentException($"بخش «{field}» باید متن باشد.");
            }
        }
        return json.Trim();
    }

    /// <summary>
    /// قانون «۱+۱» (ضد تأییدِ بی‌دلیل): وقتی ارزیابی با چک‌لیست منتشر (FINAL) می‌شود،
    /// حداقل یکی از «نقطهٔ درخشان» (strengths) یا «پیشنهاد بهبود» (improvements) باید
    /// پُر باشد. چک‌لیست خودِ آن اختیاری است؛ این قانون فقط «انتشارِ خالیِ کلامی»
    /// را مسدود می‌کند. روی حالت DRAFT اعمال نمی‌شود تا تدوین‌گر آزاد بماند.
    /// </summary>
    private static void EnsureOnePlusOne(string? checklist)
    {
        if (string.IsNullOrWhiteSpace(checklist)) return; // چک‌لیست داده نشده → قانون نمی‌بندد
        string Str(JsonNode? n) => n is JsonValue v && v.TryGetValue<string>(out var s) ? s : string.Empty;
        try
        {
            var node = JsonNode.Parse(checklist) as JsonObject;
            if (node is null) return; // چک‌لیستِ ذخیره‌شده همیشه شیء است؛ این فقط دفاعِ عمیق است
            var hasStrength = !string.IsNullOrWhiteSpace(Str(node["strengths"]));
            var hasImprovement = !string.IsNullOrWhiteSpace(Str(node["improvements"]));
            if (!hasStrength && !hasImprovement)
            {
                throw new ArgumentException(
                    "برای انتشار ارزیابی، حداقل یکی از «نقطهٔ درخشان» یا «پیشنهاد بهبود» را بنویسید؛ ارزیابیِ بدون کلام، تأییدِ بی‌دلیل است.");
            }
        }
        catch (JsonException)
        {
            // چک‌لیستِ ذخیره‌شده معتبر است؛ اگر روزی خراب بود، اینجا نمی‌بایست بندد.
        }
    }

    /// <summary>
    /// قاعدهٔ حریم ارزیابی (سند طوفان فکری §۳-الف + §۱۱-۱ «چشم ناظر از بیرون»):
    /// ۱) با تخصیص ثبت‌شده: دامنه = همان شعبه‌ها (استثنای تجمیع در ضرورت هم همین‌جاست، با Reason شفاف).
    /// ۲) بدون تخصیص: همهچیز آزاد، مگر شعبهٔ خودِ ارزیاب (مربی/عضو همان شعبه) که حتی با تخصیص
    ///    هم جز با ثبتِ استثنای صریحِ خودِ ارزیاب نامجاز است (خودارزیابی = ذی‌به‌نفع).
    /// </summary>
    private async Task EnsureEvaluatorScopeAsync(int evaluatorId, string targetType, int targetId)
    {
        int? targetBranchId = targetType == "report"
            ? await _db.DailyReports.Where(x => x.Id == targetId).Select(x => (int?)x.BranchId).FirstOrDefaultAsync()
            : await _db.LessonPlans.Where(x => x.Id == targetId).Select(x => (int?)x.BranchId).FirstOrDefaultAsync();
        if (targetBranchId is null) return; // هدف یافت نشد → ۴۰۴ در مرحلهٔ بعد

        // شعبه‌های خودِ ارزیاب (عضویت اصلی + شعبه‌های اضافی) — برای «خودارزیابی»
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == evaluatorId);
        var ownBranches = new HashSet<int>();
        if (user?.BranchId is int mainBranch) ownBranches.Add(mainBranch);
        foreach (var b in await _db.UserBranches.AsNoTracking().Where(x => x.UserId == evaluatorId).Select(x => x.BranchId).ToListAsync())
        {
            ownBranches.Add(b);
        }

        var assignments = await _db.EvaluatorBranches.AsNoTracking()
            .Where(x => x.EvaluatorId == evaluatorId && x.Active)
            .Select(x => x.BranchId)
            .ToListAsync();

        if (assignments.Contains(targetBranchId.Value)) return; // تخصیص ثبت‌شده = مجاز (استثنای شفاف)

        if (ownBranches.Contains(targetBranchId.Value))
        {
            throw new InvalidOperationException(
                "این شعبه شعبهٔ خود شماست؛ ارزیابی خودتان یا هم‌حلقه‌ای‌هایتان ممنوع است (چشم ناظر باید از بیرون باشد). اگر تجمیع در ضرورت است، استثنا باید ثبت‌شده و شفاف باشد.");
        }

        if (assignments.Count > 0)
        {
            throw new InvalidOperationException(
                "این شعبه در دامنهٔ ارزیابی شما نیست؛ تخصیص ارزیابی برای این شعبه ثبت نشده است.");
        }
    }

    public async Task<Evaluation> CreateAsync(int evaluatorId, CreateEvaluationRequest request)
    {
        await EnsureEvaluatorScopeAsync(evaluatorId, request.TargetType, request.TargetId);
        var evaluation = new Evaluation
        {
            TargetType = request.TargetType,
            TargetId = request.TargetId,
            EvaluatorId = evaluatorId,
            Scores = request.Scores ?? "{}",
            OverallComment = request.OverallComment,
            Checklist = NormalizeChecklist(request.Checklist),
            Status = request.Status is "FINAL" or "REVISED" ? request.Status : "DRAFT"
        };
        if (evaluation.Status == "FINAL")
        {
            EnsureOnePlusOne(evaluation.Checklist);
        }
        _db.Evaluations.Add(evaluation);
        await _db.SaveChangesAsync();

        if (evaluation.Status == "FINAL")
        {
            await OnFinalizedAsync(evaluation);
        }

        return await GetEvaluationWithEvaluatorAsync(evaluation.Id);
    }

    public async Task<Evaluation> UpdateAsync(int id, UpdateEvaluationRequest request)
    {
        var evaluation = await _db.Evaluations.FindAsync(id)
            ?? throw new KeyNotFoundException("Evaluation not found");
        var wasFinal = evaluation.Status == "FINAL";
        if (request.Scores is not null) evaluation.Scores = request.Scores;
        if (request.OverallComment is not null) evaluation.OverallComment = request.OverallComment;
        if (request.Checklist is not null) evaluation.Checklist = NormalizeChecklist(request.Checklist);
        if (request.Status is "FINAL" or "REVISED" or "DRAFT") evaluation.Status = request.Status;
        if (evaluation.Status == "FINAL" && !wasFinal)
        {
            EnsureOnePlusOne(evaluation.Checklist);
        }
        evaluation.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        if (evaluation.Status == "FINAL" && !wasFinal)
        {
            await OnFinalizedAsync(evaluation);
        }

        return await GetEvaluationWithEvaluatorAsync(id);
    }

    public async Task<List<Evaluation>> GetByTargetAsync(string targetType, int targetId)
    {
        return await _db.Evaluations
            .Include(e => e.Evaluator)
            .Where(e => e.TargetType == targetType && e.TargetId == targetId)
            .OrderByDescending(e => e.CreatedAt)
            .ToListAsync();
    }

    public async Task<List<Evaluation>> GetByEvaluatorAsync(int evaluatorId)
    {
        return await _db.Evaluations
            .Include(e => e.Evaluator)
            .Where(e => e.EvaluatorId == evaluatorId)
            .OrderByDescending(e => e.CreatedAt)
            .ToListAsync();
    }

    public async Task<EvaluationSummaryDto> GetSummaryAsync(string targetType, int targetId)
    {
        var evaluations = await GetByTargetAsync(targetType, targetId);
        var criteria = await GetCriteriaAsync(targetType == "report" ? "REPORT" : "LESSON_PLAN");
        var best = evaluations
            .OrderByDescending(e => e.CreatedAt)
            .FirstOrDefault(e => e.Status == "FINAL" || e.Status == "REVISED")
            ?? evaluations.OrderByDescending(e => e.CreatedAt).FirstOrDefault();

        double? percent = best is null ? null : ComputeWeightedPercent(best.Scores, criteria);

        var evaluationDtos = evaluations
            .OrderByDescending(e => e.CreatedAt)
            .Select(e => new EvaluationDto(
                e.Id,
                e.Status,
                e.Scores,
                e.OverallComment,
                e.Checklist,
                e.EvaluatorId,
                e.Evaluator?.Name,
                e.CreatedAt))
            .ToList();

        return new EvaluationSummaryDto(
            targetType,
            targetId,
            percent,
            criteria.Count,
            best is null ? 0 : CountScored(best.Scores, criteria),
            evaluationDtos);
    }

    public async Task<List<EvaluationTrendPointDto>> GetMyTrendAsync(int instructorId, string? targetType = null, int take = 30)
    {
        var wantReports = targetType is null or "report";
        var wantPlans = targetType is null or "lesson_plan";

        var reportRows = await _db.DailyReports
            .Where(r => r.InstructorId == instructorId)
            .Select(r => new { r.Id, r.Subject, r.Date })
            .ToListAsync();
        var planRows = await _db.LessonPlans
            .Where(p => p.InstructorId == instructorId)
            .Select(p => new { p.Id, p.Title, p.CreatedAt })
            .ToListAsync();
        if (!wantReports) reportRows.Clear();
        if (!wantPlans) planRows.Clear();

        var reportIds = reportRows.Select(x => x.Id).ToList();
        var planIds = planRows.Select(x => x.Id).ToList();

        var evaluations = await _db.Evaluations
            .Where(e => (e.TargetType == "report" && reportIds.Contains(e.TargetId))
                     || (e.TargetType == "lesson_plan" && planIds.Contains(e.TargetId)))
            .OrderByDescending(e => e.CreatedAt)
            .ToListAsync();
        if (evaluations.Count == 0) return [];

        var reportCriteria = await GetCriteriaAsync("REPORT");
        var planCriteria = await GetCriteriaAsync("LESSON_PLAN");
        var reportMap = reportRows.ToDictionary(x => x.Id);
        var planMap = planRows.ToDictionary(x => x.Id);

        // یک نقطه به ازای هر طرح/گزارش: آخرین ارزیابیِ نهایی‌شده، وگرنه آخرین ارزیابی.
        return evaluations
            .GroupBy(e => new { e.TargetType, e.TargetId })
            .Select(g =>
            {
                var criteria = g.Key.TargetType == "report" ? reportCriteria : planCriteria;
                var title = g.Key.TargetType == "report"
                    ? (reportMap.TryGetValue(g.Key.TargetId, out var r) ? r.Subject : null)
                    : (planMap.TryGetValue(g.Key.TargetId, out var p) ? p.Title : null);
                var chosen = g.FirstOrDefault(e => e.Status == "FINAL" || e.Status == "REVISED") ?? g.First();
                return new EvaluationTrendPointDto(
                    g.Key.TargetType,
                    g.Key.TargetId,
                    string.IsNullOrWhiteSpace(title) ? $"#{g.Key.TargetId}" : title!,
                    chosen.CreatedAt,
                    ComputeWeightedPercent(chosen.Scores ?? "{}", criteria),
                    chosen.Status);
            })
            .Where(x => x.Percent is not null)
            .OrderByDescending(x => x.EvaluatedAt)
            .Take(Math.Clamp(take, 1, 100))
            .ToList();
    }

    private async Task<Evaluation> GetEvaluationWithEvaluatorAsync(int id)    {
        return await _db.Evaluations
            .Include(e => e.Evaluator)
            .FirstAsync(e => e.Id == id);
    }

    // ===== Finalization: status + points + auto recognition =====

    private async Task OnFinalizedAsync(Evaluation evaluation)
    {
        var criteria = await GetCriteriaAsync(evaluation.TargetType == "report" ? "REPORT" : "LESSON_PLAN");
        var percent = ComputeWeightedPercent(evaluation.Scores, criteria);
        var comment = evaluation.OverallComment ?? string.Empty;

        if (evaluation.TargetType == "report")
        {
            var report = await _db.DailyReports.FindAsync(evaluation.TargetId);
            if (report is not null)
            {
                report.Status = "APPROVED";
                report.EvaluatorId = evaluation.EvaluatorId;
                report.EvaluatedAt = DateTime.UtcNow;
                if (comment.Length > 0) report.EvaluationResult = comment;
                report.UpdatedAt = DateTime.UtcNow;

                var body = comment.Length > 0 ? comment : "گزارش شما ارزیابی و تأیید شد.";
                await _notificationService.CreateAsync(report.InstructorId, "evaluation_done",
                    "گزارش شما ارزیابی شد", body);
                await _pointsService.AwardIfNewAsync(report.InstructorId, PointRules.ReportApproved, PointRules.ReportApprovedAmount, "گزارش شما تأیید شد", "report", report.Id);

                if (percent is not null && percent >= PointRules.HighEvaluationThreshold)
                {
                    await _pointsService.AwardIfNewAsync(report.InstructorId, PointRules.HighEvaluation, PointRules.HighEvaluationReportAmount,
                        $"گزارش عالی با نمره {percent:0}٪", "report", report.Id);
                    await CreateAutoRecognitionAsync(report.InstructorId, report.BranchId,
                        "گزارش درجهٔ یک", $"ارزیابی عالی گزارش «{report.Subject}» با نمره {percent:0}٪");
                }
            }
        }
        else if (evaluation.TargetType == "lesson_plan")
        {
            var plan = await _db.LessonPlans.FindAsync(evaluation.TargetId);
            if (plan is not null)
            {
                plan.Status = "APPROVED";
                plan.EvaluatorId = evaluation.EvaluatorId;
                plan.EvaluatedAt = DateTime.UtcNow;
                if (comment.Length > 0) plan.EvaluationResult = comment;
                plan.UpdatedAt = DateTime.UtcNow;

                var body = comment.Length > 0 ? comment : "طرح درس شما ارزیابی و تأیید شد.";
                await _notificationService.CreateAsync(plan.InstructorId, "evaluation_done",
                    "طرح درس شما ارزیابی شد", body);
                await _pointsService.AwardIfNewAsync(plan.InstructorId, PointRules.LessonApproved, PointRules.LessonApprovedAmount, "طرح درس شما تأیید شد", "lesson_plan", plan.Id);

                if (percent is not null && percent >= PointRules.HighEvaluationThreshold)
                {
                    await _pointsService.AwardIfNewAsync(plan.InstructorId, PointRules.HighEvaluation, PointRules.HighEvaluationLessonAmount,
                        $"طرح درس عالی با نمره {percent:0}٪", "lesson_plan", plan.Id);
                    await CreateAutoRecognitionAsync(plan.InstructorId, plan.BranchId,
                        "طرح درس درجهٔ یک", $"ارزیابی عالی طرح درس «{plan.Title}» با نمره {percent:0}٪");
                }
            }
        }

        var instructorId = evaluation.TargetType == "report"
            ? (await _db.DailyReports.FindAsync(evaluation.TargetId))?.InstructorId
            : (await _db.LessonPlans.FindAsync(evaluation.TargetId))?.InstructorId;
        if (instructorId is not null)
        {
            var instructor = await _db.Users.FindAsync(instructorId.Value);
            if (instructor is not null)
            {
                var msg = percent is not null ? $"ارزیابی شما با نمره {percent:0}٪ ثبت شد." : "ارزیابی شما ثبت شد.";
                await _nehzatHub.NotifyAsync(instructor.Phone, "success", "ارزیابی ثبت شد", msg, "/coach");
            }
        }

        await _db.SaveChangesAsync();
    }

    private async Task CreateAutoRecognitionAsync(int userId, int branchId, string title, string description)
    {
        var recognition = new Recognition
        {
            UserId = userId,
            BranchId = branchId,
            Level = "SPECIAL",
            Title = title,
            Description = description,
            AwardedBy = "سیستم (تقدیر خودکار)",
            AiSuggested = false
        };
        _db.Recognitions.Add(recognition);

        var user = await _db.Users.FindAsync(userId);
        if (user is not null)
        {
            user.RecognitionsCount += 1;
            user.UpdatedAt = DateTime.UtcNow;
        }
    }

    // ===== Weighted percent =====

    public static double? ComputeWeightedPercent(string scoresJson, List<EvaluationCriteria> criteria)
    {
        if (string.IsNullOrWhiteSpace(scoresJson)) return null;
        JsonObject scores;
        try
        {
            scores = JsonNode.Parse(scoresJson) as JsonObject
                ?? throw new JsonException();
        }
        catch (JsonException)
        {
            return null;
        }

        double weightedSum = 0;
        double weightTotal = 0;
        foreach (var criterion in criteria)
        {
            if (scores[criterion.Id.ToString()] is not { } node) continue;
            if (!double.TryParse(node.ToString(), System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var score)) continue;

            // Scores are stored as a 0-100 quality value (higher = better), matching the
            // manual form and the AI evaluator. The rubric level labels are descriptive only.
            var achieved = Math.Clamp(score, 0, 100) / 100;
            weightedSum += achieved * criterion.Weight;
            weightTotal += criterion.Weight;
        }
        return weightTotal > 0 ? weightedSum / weightTotal * 100 : null;
    }

    public static int CountScored(string scoresJson, List<EvaluationCriteria> criteria)
    {
        if (string.IsNullOrWhiteSpace(scoresJson)) return 0;
        if (JsonNode.Parse(scoresJson) is not JsonObject scores) return 0;
        return criteria.Count(c => scores[c.Id.ToString()] is not null);
    }

    public static int CountRubricLevels(string rubricJson)
    {
        if (string.IsNullOrWhiteSpace(rubricJson)) return 3;
        try
        {
            if (JsonNode.Parse(rubricJson) is JsonArray arr)
            {
                return Math.Max(arr.Count, 2);
            }
        }
        catch (JsonException)
        {
        }
        return 3;
    }

    private static string NormalizeType(string type)
    {
        return type.Trim().ToUpperInvariant() == "LESSON_PLAN" ? "LESSON_PLAN" : "REPORT";
    }
}
