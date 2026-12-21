using EducationalPlatform.Morabbi.Application.DTOs;

namespace EducationalPlatform.Morabbi.Application.Interfaces;

public interface IAnalyticsService
{
    /// <param name="branchIds">null=سراسری؛ خالی=هیچ (مدیران شعبهٔ بی‌شعبه)؛ وگرنه فهرست شعبه‌ها.</param>
    Task<AnalyticsResult> GetAnalysisAsync(int userId, string role, int[]? branchIds, string? scope, int? maktabId);
    Task<ChartsResult> GetChartsAsync(int userId, string role, int[]? branchIds);
    Task<List<InstructorStatDto>> GetInstructorsAsync(int[]? branchIds, int? maktabId);
}
