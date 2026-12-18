using EducationalPlatform.Morabbi.Application.Serialization;
using System.Text.Json.Serialization;

namespace EducationalPlatform.Morabbi.Application.DTOs;

public record CreateLessonPlanRequest(
    int? BranchId,
    string Title,
    string? Subject,
    string? Grade,
    int? SessionCount,
    string? GeneralObjective,
    [property: JsonConverter(typeof(JsonStringListConverter))]
    string? Objectives,
    string? BehavioralObjectives,
    string? SubHeadings,
    string? Prerequisites,
    string? DiagnosticEvaluation,
    string? PreparationPhase,
    string? IntroductionPhase,
    string? PresentationPhase,
    string? SummaryPhase,
    string? EvaluationPhase,
    string? SupplementaryActivities,
    string? TeachingMethod,
    string? TeachingAids,
    string? EvaluationQuestions,
    string? ContentOutline,
    string? EvaluationMethod,
    [property: JsonConverter(typeof(JsonStringListConverter))]
    string? QuranRefs,
    [property: JsonConverter(typeof(JsonStringListConverter))]
    string? HadithRefs,
    [property: JsonConverter(typeof(JsonStringListConverter))]
    string? Sources,
    string? PlanType,
    string? Approach,
    int? TraineeCount,
    string? StagePresentation,
    string? StageThinking,
    string? StageDiscussion,
    string? StageReporting,
    string? GroupEndurance,
    string? GroupSemiSpeed,
    string? GroupSpeed,
    string? EvaluationSelf,
    string? Status
);

public record UpdateLessonPlanRequest(
    string? Title,
    string? Subject,
    string? Grade,
    int? SessionCount,
    string? GeneralObjective,
    [property: JsonConverter(typeof(JsonStringListConverter))]
    string? Objectives,
    string? BehavioralObjectives,
    string? SubHeadings,
    string? Prerequisites,
    string? DiagnosticEvaluation,
    string? PreparationPhase,
    string? IntroductionPhase,
    string? PresentationPhase,
    string? SummaryPhase,
    string? EvaluationPhase,
    string? SupplementaryActivities,
    string? TeachingMethod,
    string? TeachingAids,
    string? EvaluationQuestions,
    string? ContentOutline,
    string? EvaluationMethod,
    [property: JsonConverter(typeof(JsonStringListConverter))]
    string? QuranRefs,
    [property: JsonConverter(typeof(JsonStringListConverter))]
    string? HadithRefs,
    [property: JsonConverter(typeof(JsonStringListConverter))]
    string? Sources,
    string? PlanType,
    string? Approach,
    int? TraineeCount,
    string? StagePresentation,
    string? StageThinking,
    string? StageDiscussion,
    string? StageReporting,
    string? GroupEndurance,
    string? GroupSemiSpeed,
    string? GroupSpeed,
    string? EvaluationSelf,
    string? Status
);

public record ReturnLessonPlanRequest(string? Comment);

/// <summary>علامت «طرح الگو» (فقط مدیران) — یک خط هم بگوید چرا الگو است.</summary>
public record MarkModelRequest(string? Note);
