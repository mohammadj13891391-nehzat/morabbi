using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Domain.Entities;

namespace EducationalPlatform.Morabbi.Application.Interfaces;

/// <summary>
/// آکادمی مربی: دورۀ ۸ هفته‌ای طرح‌درس/گزارش. تمرین = همان رکورد واقعی مربی؛
/// قبولی ۸۰ / خوب ۹۰ / عالی ۱۰۰ / ممتاز ۱۱۰ با پاداش‌ها.
/// </summary>
public interface IAcademyService
{
    Task<object> GetCoursesAsync(MorabbiUser current);
    Task<object> GetCourseAsync(int courseId, MorabbiUser current);
    Task<object?> GetMyAcademyAsync(int userId);
    Task<TrainingCourse> CreateCourseAsync(CreateCourseRequest request);
    Task<TrainingCourse> UpdateCourseAsync(int courseId, UpdateCourseRequest request);
    Task<TrainingLesson> AddLessonAsync(int courseId, CreateLessonRequest request);
    Task<List<TrainingEnrollment>> EnrollAsync(int actorId, EnrollRequest request);
    Task<TrainingSubmission> SubmitAsync(int userId, int lessonId, SubmitExerciseRequest request);
    Task<TrainingSubmission> ReviewAsync(int reviewerId, int submissionId, ReviewSubmissionRequest request);
    Task<TrainingCertification> CertifyAsync(int issuerId, int enrollmentId);
    Task<object> GetEnrollmentsAsync(int[]? branchIds, int? courseId, string? status);
    Task<object> GetPendingSubmissionsAsync(int[]? branchIds);
    Task<MorabbiUser> SetCoachLevelAsync(int userId, string level);
}
