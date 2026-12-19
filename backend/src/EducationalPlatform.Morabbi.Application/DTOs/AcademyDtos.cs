namespace EducationalPlatform.Morabbi.Application.DTOs;

/// <summary>آکادمی مربی — ورودی‌ها (فاز ۱: دوره/هفته دستی توسط مدیر).</summary>
public record CreateCourseRequest(
    string Title,
    string? Description,
    int CourseLevel,
    int? PassScore,
    DateTime? StartsAt,
    string? BonusNote);

public record UpdateCourseRequest(
    string? Title,
    string? Description,
    int? CourseLevel,
    int? PassScore,
    string? Status,
    DateTime? StartsAt,
    string? BonusNote);

public record CreateLessonRequest(
    int WeekNo,
    string Title,
    string? ContentMd,
    string? ExerciseType,
    string? TaskNote);

/// <summary>ثبت‌نام گروهی مربیان در دورۀ مشخص.</summary>
public record EnrollRequest(int CourseId, List<int> UserIds, int? BranchId);

/// <summary>اتصال تمرین هفتۀ دورۀ آموزشی به طرح درس/گزارش واقعی مربی.</summary>
public record SubmitExerciseRequest(string TargetType, int TargetId);

/// <summary>رد یا قبول تمرین توسط ارزیاب؛ نمره خالی = میانگین وزن‌دار آخرین ارزیابی آن رکورد.</summary>
public record ReviewSubmissionRequest(string Decision, decimal? Score, string? Note);

/// <summary>تعیین دستی سطح آکادمی مربی توسط مدیر (کارآموز/مربی‌یار/مربی).</summary>
public record SetCoachLevelRequest(string Level);
