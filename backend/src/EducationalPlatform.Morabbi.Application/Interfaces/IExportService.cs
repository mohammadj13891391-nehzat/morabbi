namespace EducationalPlatform.Morabbi.Application.Interfaces;

public record ExportFile(byte[] Content, string FileName, string ContentType);

public interface IExportService
{
    /// <param name="branchIds">null=سراسری؛ خالی=هیچ (مدیران شعبهٔ بی‌شعبه)؛ وگرنه فهرست شعبه‌ها.</param>
    Task<ExportFile> GetCsvAsync(string type, int? userId, string? role, int[]? branchIds);
    Task<ExportFile> GetReportPdfAsync(int reportId);
    Task<ExportFile> GetReportWordAsync(int reportId);
    Task<ExportFile> GetLessonPlanPdfAsync(int planId);
    Task<ExportFile> GetMonthlyPdfAsync(int year, int month, int[]? branchIds, bool isStaff);
}
