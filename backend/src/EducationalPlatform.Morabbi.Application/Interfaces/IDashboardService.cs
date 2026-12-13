namespace EducationalPlatform.Morabbi.Application.Interfaces;

public interface IDashboardService
{
    Task<object> GetSummaryAsync(int userId, string role, int? branchId);
    Task<object> GetBranchTeamAsync(int? branchId);
    Task<object> GetWeeklyKpisAsync(int? branchId);
    Task<object> GetEvaluationMetricsAsync(int evaluatorId, int? branchId);
    Task<object> GetBranchComparisonAsync();
    Task<object> SendSmartRemindersAsync(int? branchId);
    Task<object> GetStrategicOverviewAsync();
}
