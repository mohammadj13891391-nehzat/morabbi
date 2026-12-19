using EducationalPlatform.Morabbi.Application.Serialization;
using System.Text.Json.Serialization;

namespace EducationalPlatform.Morabbi.Application.DTOs;

public record CreateEvaluationRequest(
    string TargetType,
    int TargetId,
    string? Scores,
    string? OverallComment,
    string? Status,
    string? Checklist
);

public record UpdateEvaluationRequest(
    string? Scores,
    string? OverallComment,
    string? Status,
    string? Checklist
);

public record CreateEvaluationCriterionRequest(
    string Type,
    string Title,
    string? Description,
    int Weight,
    [property: JsonConverter(typeof(JsonStringListConverter))]
    string? RubricLevels
);

public record UpdateEvaluationCriterionRequest(
    string? Title,
    string? Description,
    int? Weight,
    [property: JsonConverter(typeof(JsonStringListConverter))]
    string? RubricLevels,
    bool? Active
);

public record CriterionSummary(
    int Id,
    string Title,
    string? Description,
    int Weight,
    string RubricLevels,
    double? AveragePercent,
    int EvaluatedCount,
    bool Active
);

public record EvaluationDto(
    int Id,
    string Status,
    string? Scores,
    string? OverallComment,
    string? Checklist,
    int EvaluatorId,
    string? EvaluatorName,
    DateTime CreatedAt
);

public record EvaluationSummaryDto(
    string TargetType,
    int TargetId,
    double? WeightedPercent,
    int CriteriaCount,
    int ScoredCount,
    List<EvaluationDto> Evaluations
);

/// <summary>یک نقطه از روند امتیازهای یک مربی (بر هر طرح/گزارش یک نقطه).</summary>
public record EvaluationTrendPointDto(
    string TargetType,
    int TargetId,
    string Title,
    DateTime EvaluatedAt,
    double? Percent,
    string Status
);
