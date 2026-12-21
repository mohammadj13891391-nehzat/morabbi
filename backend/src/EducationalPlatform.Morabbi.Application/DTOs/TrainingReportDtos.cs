namespace EducationalPlatform.Morabbi.Application.DTOs;

/// <summary>گزارش آماری تربیتی یک بازه.</summary>
public record TrainingReportDigestDto(
    /// <summary>week | biweek | month</summary>
    string Period,
    string PeriodLabel,
    DateTime From,
    DateTime To,
    string ScopeLabel,
    int? BranchId,
    string? BranchName,
    int ReportsCount,
    int ReportsSubmittedCount,
    int ActiveCoachesCount,
    int LessonPlansCount,
    int LessonPlansApprovedCount,
    int SessionsHeldCount,
    int AttendancePresentCount,
    int AttendanceTotalCount,
    double AttendanceRate,
    int EvaluationsCount,
    double? AverageEvaluationScore,
    int RecognitionsCount,
    DateTime GeneratedAt,
    DateTime? LastSentAt,
    /// <summary>شعبه‌های محدوده (چندشعبگی مدیران شعبه). null = سراسری.</summary>
    int[]? BranchIds = null
);

public record TrainingReportSendResult(bool Sent, int Recipients, string Message, DateTime? SentAt);
