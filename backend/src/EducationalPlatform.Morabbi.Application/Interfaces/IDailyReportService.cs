using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Domain.Entities;

namespace EducationalPlatform.Morabbi.Application.Interfaces;

public interface IDailyReportService
{
    Task<DailyReport> CreateAsync(int instructorId, CreateDailyReportRequest request);
    Task<DailyReport> UpdateAsync(int id, UpdateDailyReportRequest request);
    Task ReturnAsync(int id, int evaluatorId, string? comment);
    Task<List<DailyReport>> GetByInstructorAsync(int instructorId);
    Task<List<DailyReport>> GetByBranchAsync(int branchId);
    Task<List<DailyReport>> GetAllAsync();
    Task<DailyReport?> FindByIdAsync(int id);

    /// <summary>علامت «گزارش الگو» را می‌زند یا برمی‌دارد (فقط مدیران — کنترل نقش در کنترلر).</summary>
    Task<DailyReport> ToggleModelAsync(int id, string? note, int actorId);

    /// <summary>گنجینۀ گزارش‌ها؛ برخلاف گنجینۀ طرح‌ها فقط مدیران می‌خوانندشان.</summary>
    Task<List<DailyReport>> GetModelsAsync();
}

public interface ILessonPlanService
{
    Task<LessonPlan> CreateAsync(int instructorId, CreateLessonPlanRequest request);
    Task<LessonPlan> UpdateAsync(int id, UpdateLessonPlanRequest request);
    Task ReturnAsync(int id, int evaluatorId, string? comment);
    Task<List<LessonPlan>> GetByInstructorAsync(int instructorId);
    Task<List<LessonPlan>> GetByBranchAsync(int branchId);
    Task<List<LessonPlan>> GetAllAsync();
    Task<LessonPlan?> FindByIdAsync(int id);
    Task<LessonPlan> ToggleModelAsync(int id, string? note, int actorId);
    Task<List<LessonPlan>> GetModelsAsync();
}
