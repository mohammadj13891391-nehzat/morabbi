using EducationalPlatform.Morabbi.API.Controllers;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using EducationalPlatform.Morabbi.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Moq;
using System.Reflection;

namespace EducationalPlatform.Morabbi.Tests;

/// <summary>
/// آکادمی مربی (فاز ۱): تمرین = رکورد واقعی مربی، نمره از ارزیابی/تأیید همان رکورد،
/// رتبۀ مصوب ۸۰/۹۰/۱۰۰/۱۱۰ با پاداش‌ها (۵+۵+۵) و صدور مدرک.
/// </summary>
public class AcademyTests : IDisposable
{
    private readonly AppDbContext _db;
    private readonly Mock<INotificationService> _notifications = new();
    private readonly Mock<IPointsService> _points = new();

    public AcademyTests()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        _db = new AppDbContext(options);
    }

    public void Dispose()
    {
        _db.Database.EnsureDeleted();
        _db.Dispose();
    }

    private AcademyService Service() => new(_db, _notifications.Object, _points.Object);

    private async Task<MorabbiUser> SeedUserAsync(string role, string? coachLevel = null)
    {
        if (!await _db.Branches.AnyAsync())
        {
            _db.Branches.Add(new Branch { Name = "شعبه تست", Code = "T1" });
        }
        var user = new MorabbiUser
        {
            Name = $"{role} تستی",
            Phone = $"0912{Random.Shared.Next(1000000, 9999999)}",
            Role = role,
            BranchId = 1,
            CoachLevel = coachLevel
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        return user;
    }

    /// <summary>دورۀ ۲ هفته‌ای: هفتهٔ ۱ گزارش، هفتهٔ ۲ طرح درس (پروژۀ پایانی).</summary>
    private async Task<(TrainingCourse course, TrainingLesson week1, TrainingLesson week2)> SeedCourseAsync()
    {
        var service = Service();
        var course = await service.CreateCourseAsync(new CreateCourseRequest(
            "طرح‌درس و گزارش‌نویسی", null, 1, 80, DateTime.UtcNow.AddDays(-1), null));
        var week1 = await service.AddLessonAsync(course.Id,
            new CreateLessonRequest(1, "مبانی گزارش", null, "REPORT", "یک گزارش واقعی ثبت کن"));
        var week2 = await service.AddLessonAsync(course.Id,
            new CreateLessonRequest(2, "پروژۀ پایانی: طرح درس", null, "LESSON_PLAN", "طرح درس کامل"));
        return (course, week1, week2);
    }

    private async Task<DailyReport> SeedReportAsync(int coachId)
    {
        var report = new DailyReport
        {
            InstructorId = coachId,
            BranchId = 1,
            Subject = "گزارش تمرینی",
            Status = "SUBMITTED"
        };
        _db.DailyReports.Add(report);
        await _db.SaveChangesAsync();
        return report;
    }

    private async Task<LessonPlan> SeedPlanAsync(int coachId)
    {
        var plan = new LessonPlan
        {
            InstructorId = coachId,
            BranchId = 1,
            Title = "طرح درس تمرینی",
            Subject = "توکل",
            Status = "SUBMITTED"
        };
        _db.LessonPlans.Add(plan);
        await _db.SaveChangesAsync();
        return plan;
    }

    // ===== رتبه‌بندی (مصوب کاربر) =====

    [Theory]
    [InlineData(79.9, null)]      // زیر حد قبولی → ناموفق
    [InlineData(80, "PASS")]
    [InlineData(89.9, "PASS")]
    [InlineData(90, "GOOD")]
    [InlineData(99.9, "GOOD")]
    [InlineData(100, "EXCELLENT")]
    [InlineData(109.9, "EXCELLENT")]
    [InlineData(110, "SUPERB")]
    public void GradeFor_UsesApprovedThresholds(decimal final, string? expected)
        => Assert.Equal(expected, AcademyService.GradeFor(final, 80));

    // ===== چرخۀ کامل: ثبت‌نام → تمرین → قبولی → مدرک =====

    [Fact]
    public async Task HappyPath_Certificate_AppliesAveragePlusAllBonuses()
    {
        var coach = await SeedUserAsync("coach", "trainee");
        var evaluator = await SeedUserAsync("evaluator");
        var admin = await SeedUserAsync("admin");
        var (course, week1, week2) = await SeedCourseAsync();
        var service = Service();

        await service.EnrollAsync(admin.Id, new EnrollRequest(course.Id, new List<int> { coach.Id }, null));
        var report = await SeedReportAsync(coach.Id);
        var plan = await SeedPlanAsync(coach.Id);

        await service.SubmitAsync(coach.Id, week1.Id, new SubmitExerciseRequest("REPORT", report.Id));
        await service.ReviewAsync(evaluator.Id,
            (await _db.TrainingSubmissions.SingleAsync(s => s.LessonId == week1.Id)).Id,
            new ReviewSubmissionRequest("pass", 85m, null));
        await service.SubmitAsync(coach.Id, week2.Id, new SubmitExerciseRequest("LESSON_PLAN", plan.Id));
        await service.ReviewAsync(evaluator.Id,
            (await _db.TrainingSubmissions.SingleAsync(s => s.LessonId == week2.Id)).Id,
            new ReviewSubmissionRequest("pass", 92m, null));

        var enrollment = await _db.TrainingEnrollments.SingleAsync(e => e.UserId == coach.Id);
        var cert = await service.CertifyAsync(admin.Id, enrollment.Id);

        // میانگین ۸۸٫۵ + پاداش کامل ۱۵ (به‌موقع + بدون بازگشت + پایانی ۹۰+) = ۱۰۳٫۵ → عالی
        Assert.Equal(88.5m, cert.BaseScore);
        Assert.Equal(15, cert.BonusPoints);
        Assert.Equal(103.5m, cert.FinalScore);
        Assert.Equal("EXCELLENT", cert.Grade);
        Assert.StartsWith("MOR-AAD-", cert.CertificateNo);

        // مربی «کارآموز» پس از مدرک به «مربی یار» ارتقا می‌یابد
        Assert.Equal("coach_assistant", (await _db.Users.SingleAsync(u => u.Id == coach.Id)).CoachLevel);
        _points.Verify(p => p.AwardIfNewAsync(coach.Id, "ACADEMY_LESSON_PASSED", 10,
            It.IsAny<string>(), "academy_submission", It.IsAny<int>(), It.IsAny<string?>()), Times.Exactly(2));
    }

    [Fact]
    public async Task Certify_BelowPassMark_MarksFailedAndThrows()
    {
        var coach = await SeedUserAsync("coach", "trainee");
        var admin = await SeedUserAsync("admin");
        var (course, week1, week2) = await SeedCourseAsync();
        var service = Service();
        await service.EnrollAsync(admin.Id, new EnrollRequest(course.Id, new List<int> { coach.Id }, null));
        var report = await SeedReportAsync(coach.Id);
        await service.SubmitAsync(coach.Id, week1.Id, new SubmitExerciseRequest("REPORT", report.Id));

        // هر دو هفته قبول، اما با نمرهٔ پایین → ناموفق
        var plan = await SeedPlanAsync(coach.Id);
        await service.SubmitAsync(coach.Id, week2.Id, new SubmitExerciseRequest("LESSON_PLAN", plan.Id));
        var enrollment = await _db.TrainingEnrollments.SingleAsync(e => e.UserId == coach.Id);
        var subs = await _db.TrainingSubmissions
            .Where(s => s.EnrollmentId == enrollment.Id).ToListAsync();
        var eval = await SeedUserAsync("evaluator");
        foreach (var (sub, score) in subs.Zip(new[] { 40m, 30m }))
        {
            await service.ReviewAsync(eval.Id, sub.Id, new ReviewSubmissionRequest("pass", score, null));
        }

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CertifyAsync(admin.Id, enrollment.Id));

        Assert.Equal("failed", enrollment.Status);
        Assert.Null(enrollment.Grade);
        Assert.False(await _db.TrainingCertifications.AnyAsync(c => c.UserId == coach.Id));
        // سطح نباید ارتقا یابد
        Assert.Equal("trainee", (await _db.Users.SingleAsync(u => u.Id == coach.Id)).CoachLevel);
    }

    [Fact]
    public async Task RejectThenResubmit_LosesFirstTryBonus()
    {
        var coach = await SeedUserAsync("coach", "trainee");
        var evaluator = await SeedUserAsync("evaluator");
        var admin = await SeedUserAsync("admin");
        var (course, week1, _) = await SeedCourseAsync();
        var service = Service();
        await service.EnrollAsync(admin.Id, new EnrollRequest(course.Id, new List<int> { coach.Id }, null));
        var report = await SeedReportAsync(coach.Id);

        await service.SubmitAsync(coach.Id, week1.Id, new SubmitExerciseRequest("REPORT", report.Id));
        var sub = await _db.TrainingSubmissions.SingleAsync(s => s.LessonId == week1.Id);
        await service.ReviewAsync(evaluator.Id, sub.Id, new ReviewSubmissionRequest("reject", null, "خلاصه کوتاه‌تر شود"));
        Assert.Equal("rejected", (await _db.TrainingSubmissions.SingleAsync(s => s.Id == sub.Id)).Status);

        // ارسال مجدد همان گزارش
        await service.SubmitAsync(coach.Id, week1.Id, new SubmitExerciseRequest("REPORT", report.Id));
        await service.ReviewAsync(evaluator.Id, sub.Id, new ReviewSubmissionRequest("pass", 95m, null));

        var reloaded = await _db.TrainingSubmissions.SingleAsync(s => s.Id == sub.Id);
        Assert.Equal("passed", reloaded.Status);
        Assert.False(reloaded.FirstTryPassed);
        _notifications.Verify(n => n.CreateAsync(coach.Id, "academy_submission_returned",
            It.IsAny<string>(), It.IsAny<string>(), null), Times.Once);
    }

    // ===== قواعد اتصال تمرین =====

    [Fact]
    public async Task Submit_WrongExerciseType_Rejected()
    {
        var coach = await SeedUserAsync("coach");
        var admin = await SeedUserAsync("admin");
        var (course, week1, _) = await SeedCourseAsync();
        await Service().EnrollAsync(admin.Id, new EnrollRequest(course.Id, new List<int> { coach.Id }, null));
        var plan = await SeedPlanAsync(coach.Id);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            Service().SubmitAsync(coach.Id, week1.Id, new SubmitExerciseRequest("LESSON_PLAN", plan.Id)));
    }

    [Fact]
    public async Task Submit_DraftRecord_Rejected()
    {
        var coach = await SeedUserAsync("coach");
        var admin = await SeedUserAsync("admin");
        var (course, week1, _) = await SeedCourseAsync();
        await Service().EnrollAsync(admin.Id, new EnrollRequest(course.Id, new List<int> { coach.Id }, null));
        var draft = new DailyReport
        {
            InstructorId = coach.Id, BranchId = 1, Subject = "پیش‌نویس", Status = "DRAFT"
        };
        _db.DailyReports.Add(draft);
        await _db.SaveChangesAsync();

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            Service().SubmitAsync(coach.Id, week1.Id, new SubmitExerciseRequest("REPORT", draft.Id)));
    }

    [Fact]
    public async Task Submit_NotEnrolled_Rejected()
    {
        var coach = await SeedUserAsync("coach");
        var (_, week1, _) = await SeedCourseAsync();
        var report = await SeedReportAsync(coach.Id);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            Service().SubmitAsync(coach.Id, week1.Id, new SubmitExerciseRequest("REPORT", report.Id)));
    }

    [Fact]
    public async Task Enroll_Duplicate_SkippedSilently()
    {
        var coach = await SeedUserAsync("coach");
        var admin = await SeedUserAsync("admin");
        var (course, _, _) = await SeedCourseAsync();
        var service = Service();

        await service.EnrollAsync(admin.Id, new EnrollRequest(course.Id, new List<int> { coach.Id }, null));
        await service.EnrollAsync(admin.Id, new EnrollRequest(course.Id, new List<int> { coach.Id }, null));

        Assert.Equal(1, await _db.TrainingEnrollments.CountAsync());
    }

    [Fact]
    public async Task Certify_WhileWeeksOpen_Blocked()
    {
        var coach = await SeedUserAsync("coach");
        var admin = await SeedUserAsync("admin");
        var (course, week1, _) = await SeedCourseAsync();
        var service = Service();
        await service.EnrollAsync(admin.Id, new EnrollRequest(course.Id, new List<int> { coach.Id }, null));
        var report = await SeedReportAsync(coach.Id);
        await service.SubmitAsync(coach.Id, week1.Id, new SubmitExerciseRequest("REPORT", report.Id));

        var enrollment = await _db.TrainingEnrollments.SingleAsync(e => e.UserId == coach.Id);
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CertifyAsync(admin.Id, enrollment.Id));
    }

    [Fact]
    public async Task SetCoachLevel_InvalidValue_Rejected()
    {
        var coach = await SeedUserAsync("coach");
        await Assert.ThrowsAsync<InvalidOperationException>(() => Service().SetCoachLevelAsync(coach.Id, "super-master"));
        var updated = await Service().SetCoachLevelAsync(coach.Id, "coach");
        Assert.Equal("coach", updated.CoachLevel);
    }

    // ===== احراز هویت endpointها =====

    [Theory]
    [InlineData(nameof(AcademyController.CreateCourse))]
    [InlineData(nameof(AcademyController.Enroll))]
    [InlineData(nameof(AcademyController.Certify))]
    public void AdminEndpoints_AreRestrictedToManagers(string action)
    {
        var authorize = typeof(AcademyController).GetMethod(action)!
            .GetCustomAttribute<AuthorizeAttribute>();
        Assert.NotNull(authorize);
        Assert.Equal("admin,manager,branch_manager,branch_exec_manager", authorize!.Roles);
    }

    [Fact]
    public void CoachFacingEndpoints_HaveNoRoleGate()
    {
        // مربی باید بتواند دوره ببیند و تمرین بفرستد (فقط [Authorize] پایه، بدون محدودیت نقش)
        foreach (var name in new[] { nameof(AcademyController.Courses), nameof(AcademyController.Me), nameof(AcademyController.Submit) })
        {
            var authorize = typeof(AcademyController).GetMethod(name)!
                .GetCustomAttribute<AuthorizeAttribute>();
            Assert.True(authorize is null || string.IsNullOrEmpty(authorize.Roles), name);
        }
    }
}
