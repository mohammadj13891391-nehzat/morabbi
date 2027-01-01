using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Domain.Entities;

namespace EducationalPlatform.Morabbi.Application.Interfaces;

public interface IDailyReportService
{
    Task<DailyReport> CreateAsync(int instructorId, CreateDailyReportRequest request);
    Task<DailyReport> UpdateAsync(int id, UpdateDailyReportRequest request, int editorId);
    Task ReturnAsync(int id, int evaluatorId, string? comment);
    Task<List<DailyReport>> GetByInstructorAsync(int instructorId);
    Task<List<DailyReport>> GetByBranchAsync(int branchId);
    Task<List<DailyReport>> GetAllAsync();
    Task<DailyReport?> FindByIdAsync(int id);

    /// <summary>علامت «گزارش الگو» را می‌زند یا برمی‌دارد (فقط مدیران — کنترل نقش در کنترلر).</summary>
    Task<DailyReport> ToggleModelAsync(int id, string? note, int actorId);

    /// <summary>گنجینۀ گزارش‌ها؛ برخلاف گنجینۀ طرح‌ها فقط مدیران می‌خوانندشان.</summary>
    Task<List<DailyReport>> GetModelsAsync();

    /// <summary>تاریخچۀ ویرایش‌های این گزارش (جدیدترین اول).</summary>
    Task<List<DocumentRevision>> GetRevisionsAsync(int reportId);

    /// <summary>به نویسنده اعلان می‌دهد که سندش به‌دست مدیر ویرایش شده است.</summary>
    Task NotifyInstructorEditedAsync(int reportId, int editorId, string editorName, string subject);
}

public interface ILessonPlanService
{
    Task<LessonPlan> CreateAsync(int instructorId, CreateLessonPlanRequest request);
    Task<LessonPlan> UpdateAsync(int id, UpdateLessonPlanRequest request, int editorId);
    Task ReturnAsync(int id, int evaluatorId, string? comment);
    Task<List<LessonPlan>> GetByInstructorAsync(int instructorId);
    Task<List<LessonPlan>> GetByBranchAsync(int branchId);
    Task<List<LessonPlan>> GetAllAsync();
    Task<LessonPlan?> FindByIdAsync(int id);
    Task<LessonPlan> ToggleModelAsync(int id, string? note, int actorId);
    Task<List<LessonPlan>> GetModelsAsync();

    /// <summary>تاریخچۀ ویرایش‌های این طرح درس (جدیدترین اول).</summary>
    Task<List<DocumentRevision>> GetRevisionsAsync(int planId);

    /// <summary>به نویسنده اعلان می‌دهد که سندش به‌دست مدیر ویرایش شده است.</summary>
    Task NotifyInstructorEditedAsync(int planId, int editorId, string editorName, string title);
}
