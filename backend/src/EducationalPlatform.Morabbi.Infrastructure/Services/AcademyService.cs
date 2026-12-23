using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Extensions;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

/// <summary>
/// آکادمی مربی — فاز ۱. تمرین هر هفته، همان طرح درس/گزارش واقعی مربی است؛
/// ارزیاب قبول/رد می‌کند (نمره از ارزیابی رسمیِ همان رکورد برداشته می‌شود).
/// نمرۀ نهایی = میانگین تمرینات + پاداش (حداکثر ۱۵).
/// رتبۀ مصوب: قبولی ۸۰ / خوب ۹۰ / عالی ۱۰۰ / ممتاز ۱۱۰.
/// </summary>
public class AcademyService : IAcademyService
{
    public const decimal GoodAt = 90m;
    public const decimal ExcellentAt = 100m;
    public const decimal SuperbAt = 110m;

    public const string LevelTrainee = "trainee";
    public const string LevelAssistant = "coach_assistant"; // مربی یار
    public const string LevelCoach = "coach";

    private const int OnTimeBonus = 5;
    private const int FirstTryBonus = 5;
    private const int FinalProjectBonus = 5;
    private const decimal FinalProjectScoreAt = 90m;

    private readonly AppDbContext _db;
    private readonly INotificationService _notifications;
    private readonly IPointsService _points;

    public AcademyService(AppDbContext db, INotificationService notifications, IPointsService points)
    {
        _db = db;
        _notifications = notifications;
        _points = points;
    }

    /// <summary>ستادی بودن از روی همۀ نقش‌های فعال (اصلی + تکمیلی تأییدشده).</summary>
    internal static bool IsStaff(MorabbiUser u) =>
        RoleNames.Staff.Contains(RoleNames.Highest(u.ActiveRoles()));

    /// <summary>رتبۀ نهایی طبق آستانه‌های مصوب؛ زیر حد قبولی = null (ناموفق).</summary>
    public static string? GradeFor(decimal final, int passScore) =>
        final >= SuperbAt ? "SUPERB"
        : final >= ExcellentAt ? "EXCELLENT"
        : final >= GoodAt ? "GOOD"
        : final >= passScore ? "PASS"
        : null;

    // ===== دوره و هفته =====

    public async Task<object> GetCoursesAsync(MorabbiUser current)
    {
        var staff = IsStaff(current);
        var courses = await _db.TrainingCourses
            .Where(c => staff || c.Status == "published")
            .OrderByDescending(c => c.StartsAt ?? c.CreatedAt)
            .ToListAsync();
        var lessonCounts = await _db.TrainingLessons
            .Where(l => courses.Select(c => c.Id).Contains(l.CourseId))
            .GroupBy(l => l.CourseId)
            .Select(g => new { CourseId = g.Key, Count = g.Count() })
            .ToListAsync();
        var myEnrollments = await _db.TrainingEnrollments
            .Where(e => e.UserId == current.Id)
            .ToListAsync();

        return courses.Select(c => new
        {
            c.Id,
            c.Title,
            c.Description,
            c.CourseLevel,
            c.PassScore,
            c.Status,
            c.StartsAt,
            c.BonusNote,
            lessonCount = lessonCounts.FirstOrDefault(x => x.CourseId == c.Id)?.Count ?? 0,
            myEnrollment = myEnrollments.FirstOrDefault(e => e.CourseId == c.Id) is { } en
                ? new { en.Id, en.Status, en.StartedAt, en.FinalScore, en.Grade }
                : null
        }).ToList();
    }

    public async Task<object> GetCourseAsync(int courseId, MorabbiUser current)
    {
        var course = await _db.TrainingCourses.FirstOrDefaultAsync(c => c.Id == courseId)
            ?? throw new KeyNotFoundException();
        if (!IsStaff(current) && course.Status != "published")
        {
            throw new KeyNotFoundException(); // دورۀ پیش‌نویس فقط برای مدیران
        }
        var lessons = await _db.TrainingLessons
            .Where(l => l.CourseId == courseId)
            .OrderBy(l => l.WeekNo)
            .ToListAsync();
        var enrollment = await _db.TrainingEnrollments
            .FirstOrDefaultAsync(e => e.CourseId == courseId && e.UserId == current.Id);
        var submissions = enrollment is null
            ? new List<TrainingSubmission>()
            : await _db.TrainingSubmissions.Where(s => s.EnrollmentId == enrollment.Id).ToListAsync();

        return new
        {
            course = new
            {
                course.Id,
                course.Title,
                course.Description,
                course.CourseLevel,
                course.PassScore,
                course.Status,
                course.StartsAt,
                course.BonusNote
            },
            lessons = lessons.Select(l => new
            {
                l.Id,
                l.WeekNo,
                l.Title,
                l.ContentMd,
                l.ExerciseType,
                l.TaskNote,
                submission = submissions.FirstOrDefault(s => s.LessonId == l.Id) is { } s0
                    ? new { s0.Id, s0.Status, s0.Score, s0.SubmittedAt, s0.ReviewNote, s0.OnTime, s0.FirstTryPassed }
                    : null
            }).ToList(),
            enrollment = enrollment is null
                ? null
                : new { enrollment.Id, enrollment.Status, enrollment.StartedAt, enrollment.FinalScore, enrollment.Grade }
        };
    }

    public async Task<object?> GetMyAcademyAsync(int userId)
    {
        var enrollment = await _db.TrainingEnrollments
            .Include(e => e.Course)
            .Include(e => e.User)
            .Where(e => e.UserId == userId)
            .OrderByDescending(e => e.Status == "active")
            .ThenByDescending(e => e.Id)
            .FirstOrDefaultAsync();
        var certifications = await _db.TrainingCertifications
            .Where(c => c.UserId == userId)
            .OrderByDescending(c => c.IssuedAt)
            .ToListAsync();
        if (enrollment is null)
        {
            return certifications.Count == 0
                ? null
                : new { enrollment = (object?)null, certifications };
        }

        var lessons = await _db.TrainingLessons
            .Where(l => l.CourseId == enrollment.CourseId)
            .OrderBy(l => l.WeekNo)
            .ToListAsync();
        var submissions = await _db.TrainingSubmissions
            .Where(s => s.EnrollmentId == enrollment.Id)
            .ToListAsync();

        return new
        {
            enrollment = new
            {
                enrollment.Id,
                courseId = enrollment.CourseId,
                courseTitle = enrollment.Course?.Title,
                passScore = enrollment.Course?.PassScore ?? 80,
                enrollment.Status,
                enrollment.StartedAt,
                enrollment.FinalScore,
                enrollment.Grade,
                coachLevel = enrollment.User?.CoachLevel,
                lessons = lessons.Select(l => new
                {
                    l.Id,
                    l.WeekNo,
                    l.Title,
                    l.ExerciseType,
                    submission = submissions.FirstOrDefault(s => s.LessonId == l.Id) is { } s0
                        ? new { s0.Id, s0.Status, s0.Score, s0.SubmittedAt, s0.ReviewNote }
                        : null
                }).ToList()
            },
            certifications = certifications.Select(c => new
            {
                c.Id,
                c.CertificateNo,
                c.BaseScore,
                c.BonusPoints,
                c.FinalScore,
                c.Grade,
                c.IssuedAt
            }).ToList()
        };
    }

    // ===== ساخت دوره (مدیر) =====

    public async Task<TrainingCourse> CreateCourseAsync(CreateCourseRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
        {
            throw new InvalidOperationException("عنوان دوره لازم است.");
        }
        var course = new TrainingCourse
        {
            Title = request.Title.Trim(),
            Description = request.Description,
            CourseLevel = Math.Clamp(request.CourseLevel, 1, 3),
            PassScore = Math.Clamp(request.PassScore ?? 80, 50, 100),
            Status = "draft",
            StartsAt = request.StartsAt,
            BonusNote = request.BonusNote
        };
        _db.TrainingCourses.Add(course);
        await _db.SaveChangesAsync();
        return course;
    }

    public async Task<TrainingCourse> UpdateCourseAsync(int courseId, UpdateCourseRequest request)
    {
        var course = await _db.TrainingCourses.FirstOrDefaultAsync(c => c.Id == courseId)
            ?? throw new KeyNotFoundException("دوره پیدا نشد.");
        if (request.Title is not null) course.Title = request.Title.Trim();
        if (request.Description is not null) course.Description = request.Description;
        if (request.CourseLevel is int lv) course.CourseLevel = Math.Clamp(lv, 1, 3);
        if (request.PassScore is int ps) course.PassScore = Math.Clamp(ps, 50, 100);
        if (request.Status is not null)
        {
            if (request.Status is not ("draft" or "published" or "archived"))
            {
                throw new InvalidOperationException("وضعیت باید draft، published یا archived باشد.");
            }
            course.Status = request.Status;
        }
        if (request.StartsAt is not null) course.StartsAt = request.StartsAt;
        if (request.BonusNote is not null) course.BonusNote = request.BonusNote;
        course.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return course;
    }

    public async Task<TrainingLesson> AddLessonAsync(int courseId, CreateLessonRequest request)
    {
        _ = await _db.TrainingCourses.FirstOrDefaultAsync(c => c.Id == courseId)
            ?? throw new KeyNotFoundException("دوره پیدا نشد.");
        if (string.IsNullOrWhiteSpace(request.Title))
        {
            throw new InvalidOperationException("عنوان هفته لازم است.");
        }
        if (await _db.TrainingLessons.AnyAsync(l => l.CourseId == courseId && l.WeekNo == request.WeekNo))
        {
            throw new InvalidOperationException($"هفتۀ {request.WeekNo} در این دوره قبلاً تعریف شده است.");
        }

        var lesson = new TrainingLesson
        {
            CourseId = courseId,
            WeekNo = request.WeekNo,
            Title = request.Title.Trim(),
            ContentMd = request.ContentMd,
            ExerciseType = NormalizeType(request.ExerciseType),
            TaskNote = request.TaskNote
        };
        _db.TrainingLessons.Add(lesson);
        await _db.SaveChangesAsync();
        return lesson;
    }

    public async Task<List<TrainingEnrollment>> EnrollAsync(int actorId, EnrollRequest request)
    {
        var course = await _db.TrainingCourses.FirstOrDefaultAsync(c => c.Id == request.CourseId)
            ?? throw new KeyNotFoundException("دوره پیدا نشد.");
        var created = new List<TrainingEnrollment>();

        foreach (var userId in request.UserIds.Distinct())
        {
            var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId)
                ?? throw new KeyNotFoundException($"کاربر {userId} پیدا نشد.");
            if (await _db.TrainingEnrollments.AnyAsync(e => e.CourseId == course.Id && e.UserId == userId))
            {
                continue; // ثبت‌نام تکراری رد می‌شود
            }

            var enrollment = new TrainingEnrollment
            {
                CourseId = course.Id,
                UserId = userId,
                BranchId = request.BranchId ?? user.BranchId
            };
            _db.TrainingEnrollments.Add(enrollment);
            created.Add(enrollment);
        }

        await _db.SaveChangesAsync();
        foreach (var e in created)
        {
            await _notifications.CreateAsync(e.UserId, "academy_enrolled",
                "ثبت‌نام در دورۀ آکادمی", $"«{course.Title}» را شروع کنید — هفتهٔ اول منتظر شماست.");
        }
        return created;
    }

    // ===== تمرین هفتگی =====

    public async Task<TrainingSubmission> SubmitAsync(int userId, int lessonId, SubmitExerciseRequest request)
    {
        var lesson = await _db.TrainingLessons.Include(l => l.Course)
            .FirstOrDefaultAsync(l => l.Id == lessonId)
            ?? throw new KeyNotFoundException("هفتۀ دوره پیدا نشد.");
        var course = lesson.Course ?? throw new KeyNotFoundException("دورۀ این هفته حذف شده است.");
        var enrollment = await _db.TrainingEnrollments
            .FirstOrDefaultAsync(e => e.CourseId == course.Id && e.UserId == userId && e.Status == "active")
            ?? throw new InvalidOperationException("در این دوره ثبت‌نام فعالی ندارید.");

        var targetType = NormalizeType(request.TargetType);
        if (targetType != NormalizeType(lesson.ExerciseType))
        {
            throw new InvalidOperationException(
                $"تمرین این هفته باید {(lesson.ExerciseType == "REPORT" ? "گزارش روزانه" : "طرح درس")} باشد.");
        }

        var (exists, isDraft, title) = await GetTargetAsync(targetType, request.TargetId, userId);
        if (!exists)
        {
            throw new KeyNotFoundException($"{(targetType == "REPORT" ? "گزارش" : "طرح درس")} «{request.TargetId}» برای شما یافت نشد.");
        }
        if (isDraft)
        {
            throw new InvalidOperationException("اول تمرین را در سامانه «ثبت» (ارسال) کنید، بعد به دوره متصلش کنید.");
        }

        var submission = await _db.TrainingSubmissions
            .FirstOrDefaultAsync(s => s.EnrollmentId == enrollment.Id && s.LessonId == lesson.Id);
        var now = DateTime.UtcNow;
        var start = (course.StartsAt ?? enrollment.StartedAt).Date;
        var due = start.AddDays(lesson.WeekNo * 7);
        var onTime = now <= due;

        if (submission is null)
        {
            submission = new TrainingSubmission
            {
                EnrollmentId = enrollment.Id,
                LessonId = lesson.Id,
                UserId = userId,
                TargetType = targetType,
                TargetId = request.TargetId,
                Status = "submitted",
                SubmittedAt = now,
                OnTime = onTime,
                FirstTryPassed = true // تا شاهد بازگشتی نباشد، دفعۀ اول است
            };
            _db.TrainingSubmissions.Add(submission);
        }
        else
        {
            if (submission.Status == "passed")
            {
                throw new InvalidOperationException("این هفته قبلاً قبول شده است.");
            }
            // ارسال مجدد (پس از رد) — «دفعۀ اول» دیگر صادق نیست
            if (submission.Status == "rejected")
            {
                submission.FirstTryPassed = false;
            }
            submission.TargetType = targetType;
            submission.TargetId = request.TargetId;
            submission.Status = "submitted";
            submission.SubmittedAt = now;
            submission.OnTime = submission.OnTime && onTime; // اگر تاخیر داشت، همان‌جا ثبت می‌ماند
            submission.UpdatedAt = now;
        }

        await _db.SaveChangesAsync();
        return submission;
    }

    public async Task<TrainingSubmission> ReviewAsync(int reviewerId, int submissionId, ReviewSubmissionRequest request)
    {
        var submission = await _db.TrainingSubmissions
            .Include(s => s.Lesson).ThenInclude(l => l!.Course)
            .Include(s => s.Enrollment)
            .FirstOrDefaultAsync(s => s.Id == submissionId)
            ?? throw new KeyNotFoundException("تمرین پیدا نشد.");
        if (submission.Status is not ("submitted" or "rejected"))
        {
            throw new InvalidOperationException($"وضعیت فعلی ({submission.Status}) قابل بررسی نیست.");
        }

        var decision = (request.Decision ?? "").Trim().ToLowerInvariant();
        var reviewer = await _db.Users.FirstOrDefaultAsync(u => u.Id == reviewerId);
        var weekTitle = $"هفتۀ {submission.Lesson?.WeekNo} — {submission.Lesson?.Title}";

        if (decision == "reject")
        {
            submission.Status = "rejected";
            submission.FirstTryPassed = false;
            submission.ReviewedAt = DateTime.UtcNow;
            submission.ReviewedById = reviewerId;
            submission.ReviewNote = request.Note;
            submission.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
            await _notifications.CreateAsync(submission.UserId, "academy_submission_returned",
                "تمرین دورۀ آموزشی بازگردانده شد", $"{weekTitle} با نظر «{request.Note ?? "—"}» برای اصلاح.");
            return submission;
        }

        if (decision != "pass")
        {
            throw new InvalidOperationException("تصمیم باید pass یا reject باشد.");
        }

        var score = request.Score ?? await AutoScoreAsync(submission.TargetType, submission.TargetId);
        if (score is null)
        {
            throw new InvalidOperationException("نمره‌ای در دسترس نیست — ارزیابیِ آن رکورد را ثبت کنید یا نمره را دستی وارد کنید.");
        }
        score = Math.Clamp(score.Value, 0m, 100m);

        submission.Status = "passed";
        submission.Score = score;
        submission.ReviewedAt = DateTime.UtcNow;
        submission.ReviewedById = reviewerId;
        submission.ReviewNote = request.Note;
        submission.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        await _points.AwardIfNewAsync(submission.UserId, PointRules.AcademyLessonPassed,
            PointRules.AcademyLessonPassedAmount, $"قبولی تمرین {weekTitle}",
            "academy_submission", submission.Id, reviewer?.Name);
        await _notifications.CreateAsync(submission.UserId, "academy_submission_passed",
            "تمرین دوره قبول شد ✅", $"{weekTitle} با نمرۀ {score:0}.");

        // همۀ هفته‌ها تمام شد؟ → یادآور صدور مدرک
        if (submission.Lesson?.CourseId is int courseId)
        {
            var total = await _db.TrainingLessons.CountAsync(l => l.CourseId == courseId);
            var passed = await _db.TrainingSubmissions.CountAsync(
                s => s.EnrollmentId == submission.EnrollmentId && s.Status == "passed");
            if (total > 0 && passed >= total)
            {
                await _notifications.CreateAsync(submission.UserId, "academy_ready",
                    "همۀ هفته‌ها تمام شد 🎓", "آمادهٔ صدور مدرک هستید؛ با مسئول شعبه هماهنگ کنید.");
            }
        }
        return submission;
    }

    // ===== صدور مدرک =====

    public async Task<TrainingCertification> CertifyAsync(int issuerId, int enrollmentId)
    {
        var enrollment = await _db.TrainingEnrollments
            .Include(e => e.Course)
            .Include(e => e.User)
            .FirstOrDefaultAsync(e => e.Id == enrollmentId)
            ?? throw new KeyNotFoundException("ثبت‌نام پیدا نشد.");
        if (enrollment.Status != "active")
        {
            throw new InvalidOperationException("این دوره قبلاً مختومه شده است.");
        }

        var lessons = await _db.TrainingLessons
            .Where(l => l.CourseId == enrollment.CourseId)
            .OrderBy(l => l.WeekNo)
            .ToListAsync();
        if (lessons.Count == 0)
        {
            throw new InvalidOperationException("این هنوز هفته‌ای تعریف نشده دارد؛ ابتدا هفته‌های دوره را بسازید.");
        }

        var submissions = await _db.TrainingSubmissions
            .Where(s => s.EnrollmentId == enrollment.Id && s.Status == "passed")
            .ToListAsync();
        var passedLessonIds = submissions.Select(s => s.LessonId).ToHashSet();
        if (lessons.Any(l => !passedLessonIds.Contains(l.Id)))
        {
            throw new InvalidOperationException("همۀ هفته‌ها قبول نشده‌اند؛ صدور مدرک زود است.");
        }

        var baseScore = submissions.Average(s => s.Score ?? 0m);
        var bonus = 0;
        if (submissions.All(s => s.OnTime)) bonus += OnTimeBonus;
        if (submissions.All(s => s.FirstTryPassed)) bonus += FirstTryBonus;
        var last = lessons[^1];
        if (submissions.FirstOrDefault(s => s.LessonId == last.Id)?.Score is decimal lastScore
            && lastScore >= FinalProjectScoreAt)
        {
            bonus += FinalProjectBonus;
        }
        var final = Math.Round(baseScore + bonus, 1);

        var passScore = enrollment.Course?.PassScore ?? 80;
        var grade = GradeFor(final, passScore);
        if (grade is null)
        {
            enrollment.Status = "failed";
            enrollment.FinalScore = final;
            enrollment.CompletedAt = DateTime.UtcNow;
            enrollment.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
            await _notifications.CreateAsync(enrollment.UserId, "academy_failed",
                "دورۀ آموزشی ناتمام ماند", $"نمرۀ نهایی {final:0} زیر حد قبولی ({passScore}) است. با مسئول شعبه برای تکرار هفته‌ها صحبت کنید.");
            throw new InvalidOperationException($"نمرۀ نهایی {final:0} زیر حد قبولی است؛ دوره «ناموفق» ثبت شد.");
        }

        var issuer = await _db.Users.FirstOrDefaultAsync(u => u.Id == issuerId);
        var seq = await _db.TrainingCertifications.CountAsync() + 1;
        var certification = new TrainingCertification
        {
            EnrollmentId = enrollment.Id,
            UserId = enrollment.UserId,
            CourseId = enrollment.CourseId,
            CertificateNo = $"MOR-AAD-{DateTime.UtcNow:yyyyMMdd}-{seq:D4}",
            BaseScore = Math.Round(baseScore, 1),
            BonusPoints = bonus,
            FinalScore = final,
            Grade = grade,
            IssuedById = issuerId
        };
        _db.TrainingCertifications.Add(certification);

        enrollment.Status = "completed";
        enrollment.FinalScore = final;
        enrollment.Grade = grade;
        enrollment.CompletedAt = DateTime.UtcNow;
        enrollment.UpdatedAt = DateTime.UtcNow;

        // ارتقای سطح: کارآموز ← مربی یار (سطح‌های پیشین دست‌نخورده می‌مانند)
        if (enrollment.User is { } user && user.CoachLevel == LevelTrainee)
        {
            user.CoachLevel = LevelAssistant;
        }

        await _db.SaveChangesAsync();

        var gradeBonus = grade switch { "GOOD" => 20, "EXCELLENT" => 40, "SUPERB" => 60, _ => 0 };
        await _points.AwardIfNewAsync(enrollment.UserId, PointRules.AcademyCourseCompleted,
            PointRules.AcademyCourseCompletedAmount + gradeBonus,
            $"مدرک «{enrollment.Course?.Title}» — رتبۀ {GradeLabel(grade)} (نمره {final:0})",
            "academy_enrollment", enrollment.Id, issuer?.Name);
        await _notifications.CreateAsync(enrollment.UserId, "academy_certificate",
            $"مدرک صادر شد: {GradeLabel(grade)} 🎓",
            $"{enrollment.Course?.Title} — نمرۀ نهایی {final:0} ({baseScore:0} + پاداش {bonus}).");
        return certification;
    }

    // ===== پنل مدیریت =====

    public async Task<object> GetEnrollmentsAsync(int[]? branchIds, int? courseId, string? status)
    {
        var query = _db.TrainingEnrollments
            .Include(e => e.User)
            .Include(e => e.Course)
            .Include(e => e.Branch)
            .AsQueryable();
        if (branchIds is { Length: > 0 })
        {
            var ids = branchIds;
            query = query.Where(e => e.BranchId != null && ids.Contains(e.BranchId.Value));
        }
        if (courseId is int c) query = query.Where(e => e.CourseId == c);
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(e => e.Status == status);

        var enrollments = await query.OrderByDescending(e => e.Id).ToListAsync();
        var courseIds = enrollments.Select(e => e.CourseId).Distinct().ToList();
        var lessonCounts = await _db.TrainingLessons
            .Where(l => courseIds.Contains(l.CourseId))
            .GroupBy(l => l.CourseId)
            .Select(g => new { CourseId = g.Key, Count = g.Count() })
            .ToListAsync();
        var enrollmentIds = enrollments.Select(e => e.Id).ToList();
        var submissions = await _db.TrainingSubmissions
            .Where(s => enrollmentIds.Contains(s.EnrollmentId))
            .ToListAsync();

        return enrollments.Select(e =>
        {
            var subs = submissions.Where(s => s.EnrollmentId == e.Id).ToList();
            var passed = subs.Count(s => s.Status == "passed");
            var total = lessonCounts.FirstOrDefault(x => x.CourseId == e.CourseId)?.Count ?? 0;
            return new
            {
                e.Id,
                userId = e.UserId,
                userName = e.User?.Name,
                coachLevel = e.User?.CoachLevel,
                branchId = e.BranchId,
                branchName = e.Branch?.Name,
                courseId = e.CourseId,
                courseTitle = e.Course?.Title,
                e.Status,
                e.StartedAt,
                e.FinalScore,
                e.Grade,
                passedCount = passed,
                totalLessons = total,
                avgScore = passed > 0 ? Math.Round(subs.Where(s => s.Status == "passed").Average(s => s.Score ?? 0m), 1) : (decimal?)null,
                readyToCertify = e.Status == "active" && total > 0 && passed >= total
            };
        }).ToList();
    }

    public async Task<object> GetPendingSubmissionsAsync(int[]? branchIds)
    {
        var query = _db.TrainingSubmissions
            .Include(s => s.User).ThenInclude(u => u!.Branch)
            .Include(s => s.Lesson).ThenInclude(l => l!.Course)
            .Include(s => s.Enrollment)
            .Where(s => s.Status == "submitted");
        if (branchIds is { Length: > 0 })
        {
            var ids = branchIds;
            query = query.Where(s =>
                (s.Enrollment != null && s.Enrollment.BranchId != null && ids.Contains(s.Enrollment.BranchId.Value))
                || (s.User != null && s.User.BranchId != null && ids.Contains(s.User.BranchId.Value)));
        }

        var submissions = await query.OrderBy(s => s.SubmittedAt).ToListAsync();
        var reportIds = submissions.Where(s => s.TargetType == "REPORT").Select(s => s.TargetId).ToList();
        var planIds = submissions.Where(s => s.TargetType == "LESSON_PLAN").Select(s => s.TargetId).ToList();
        var reports = await _db.DailyReports
            .Where(r => reportIds.Contains(r.Id))
            .Select(r => new { r.Id, r.Subject, r.Status })
            .ToListAsync();
        var plans = await _db.LessonPlans
            .Where(p => planIds.Contains(p.Id))
            .Select(p => new { p.Id, p.Title, p.Status })
            .ToListAsync();

        var result = new List<object>();
        foreach (var s in submissions)
        {
            var target = s.TargetType == "REPORT"
                ? reports.FirstOrDefault(r => r.Id == s.TargetId)
                : null;
            var plan = s.TargetType == "LESSON_PLAN"
                ? plans.FirstOrDefault(p => p.Id == s.TargetId)
                : null;
            result.Add(new
            {
                s.Id,
                userId = s.UserId,
                userName = s.User?.Name,
                branchName = s.User?.Branch?.Name,
                courseTitle = s.Lesson?.Course?.Title,
                weekNo = s.Lesson?.WeekNo,
                lessonTitle = s.Lesson?.Title,
                s.TargetType,
                s.TargetId,
                targetTitle = target?.Subject ?? plan?.Title,
                targetStatus = target?.Status ?? plan?.Status,
                s.SubmittedAt,
                s.OnTime,
                s.FirstTryPassed,
                autoScore = await AutoScoreAsync(s.TargetType, s.TargetId)
            });
        }
        return result;
    }

    public async Task<MorabbiUser> SetCoachLevelAsync(int userId, string level)
    {
        var normalized = (level ?? "").Trim().ToLowerInvariant();
        if (normalized is not (LevelTrainee or LevelAssistant or LevelCoach))
        {
            throw new InvalidOperationException("سطح باید trainee، coach_assistant یا coach باشد.");
        }
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new KeyNotFoundException("کاربر پیدا نشد.");
        user.CoachLevel = normalized;
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return user;
    }

    // ===== کمکی =====

    internal static string NormalizeType(string? t) =>
        string.Equals((t ?? "").Trim(), "LESSON_PLAN", StringComparison.OrdinalIgnoreCase) ? "LESSON_PLAN" : "REPORT";

    internal static string GradeLabel(string? grade) => grade switch
    {
        "SUPERB" => "ممتاز",
        "EXCELLENT" => "عالی",
        "GOOD" => "خوب",
        _ => "قبولی"
    };

    private async Task<(bool Exists, bool IsDraft, string? Title)> GetTargetAsync(string targetType, int targetId, int userId)
    {
        if (targetType == "REPORT")
        {
            var r = await _db.DailyReports.FirstOrDefaultAsync(x => x.Id == targetId && x.InstructorId == userId);
            return (r is not null, r?.Status == "DRAFT", r?.Subject);
        }
        var p = await _db.LessonPlans.FirstOrDefaultAsync(x => x.Id == targetId && x.InstructorId == userId);
        return (p is not null, p?.Status == "DRAFT", p?.Title);
    }

    /// <summary>میانگین وزن‌دارِ آخرین ارزیابی رسمیِ همان رکورد (همان منطق کارنامه).</summary>
    private async Task<decimal?> AutoScoreAsync(string targetType, int targetId)
    {
        var isPlan = targetType == "LESSON_PLAN";
        var storedTypes = isPlan ? new[] { "lesson_plan", "LESSON_PLAN" } : new[] { "report", "REPORT" };
        var best = await _db.Evaluations
            .Where(e => storedTypes.Contains(e.TargetType) && e.TargetId == targetId)
            .OrderByDescending(e => e.CreatedAt)
            .FirstOrDefaultAsync(e => e.Status == "FINAL" || e.Status == "REVISED")
            ?? await _db.Evaluations
                .Where(e => storedTypes.Contains(e.TargetType) && e.TargetId == targetId)
                .OrderByDescending(e => e.CreatedAt)
                .FirstOrDefaultAsync();
        if (best is null) return null;

        var criteria = await _db.EvaluationCriteria
            .Where(c => c.Type == (isPlan ? "LESSON_PLAN" : "REPORT") && c.Active)
            .ToListAsync();
        var percent = EvaluationService.ComputeWeightedPercent(best.Scores, criteria);
        return percent is null ? null : Math.Round((decimal)percent.Value, 1);
    }
}

