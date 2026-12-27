namespace EducationalPlatform.Morabbi.Application.Interfaces;

public interface IDashboardService
{
    /// <param name="branchIds">null=سراسری؛ خالی=هیچ (مدیران شعبهٔ بی‌شعبه)؛ وگرنه فهرست شعبه‌ها.</param>
    Task<object> GetSummaryAsync(int userId, string role, int[]? branchIds);
    Task<object> GetBranchTeamAsync(int[]? branchIds, int viewerId = 0, bool canSeeFullNames = false);
    Task<object> GetWeeklyKpisAsync(int[]? branchIds);
    Task<object> GetEvaluationMetricsAsync(int evaluatorId, int[]? branchIds);
    Task<object> GetBranchComparisonAsync();
    Task<object> SendSmartRemindersAsync(int[]? branchIds, int viewerId = 0, bool canSeeFullNames = false);
    Task<object> GetStrategicOverviewAsync();
}
