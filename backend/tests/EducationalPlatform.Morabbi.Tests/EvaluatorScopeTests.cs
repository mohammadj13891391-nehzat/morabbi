using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using EducationalPlatform.Morabbi.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;

namespace EducationalPlatform.Morabbi.Tests;

/// <summary>
/// قاعدهٔ حریم ارزیابی (سند طوفان فکری §۳-الف + §۱۱-۱ «چشم ناظر از بیرون»):
/// خودارزیابی شعبهٔ خودِ ارزیاب ممنوع است؛ دامنه فقط با تخصیص ثبت‌شده (استثنای شفاف) باز می‌شود.
/// اصل کد: دادهٔ ساختگی سالم است — یا مجاز است و ثبت می‌شود، یا با پیام فارسی ۴۰۳ خورده می‌شود.
/// </summary>
public class EvaluatorScopeTests : IDisposable
{
    private readonly AppDbContext _db;

    public EvaluatorScopeTests()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        _db = new AppDbContext(options);
        _db.Database.EnsureCreated();
    }

    public void Dispose()
    {
        _db.Database.EnsureDeleted();
        _db.Dispose();
    }

    private EvaluationService Service() =>
        new(_db, new Mock<INotificationService>().Object, new Mock<INehzatHubClient>().Object, new Mock<IPointsService>().Object);

    private async Task<(MorabbiUser coach, MorabbiUser evaluator, MorabbiUser hqEvaluator, int reportId)> SeedAsync()
    {
        _db.Branches.Add(new Branch { Name = "شعبۀ یک" });
        _db.Branches.Add(new Branch { Name = "شعبۀ دو" });
        await _db.SaveChangesAsync();

        var coach = new MorabbiUser { Name = "مربی شعبۀ یک", Phone = $"0912{Random.Shared.Next(1000000, 9999999)}", Role = "coach", BranchId = 1 };
        // ارزیاب هم‌شعبه‌ای (هم‌مربی یک شعبه) — ذی‌به‌نفعِ کلاسیک
        var evaluator = new MorabbiUser { Name = "ارزیاب هم‌شعبه", Phone = $"0912{Random.Shared.Next(1000000, 9999999)}", Role = "evaluator", BranchId = 1 };
        // ارزیاب ستادی (بدون شعبه)
        var hqEvaluator = new MorabbiUser { Name = "ارزیاب ستادی", Phone = $"0912{Random.Shared.Next(1000000, 9999999)}", Role = "evaluator" };
        _db.Users.AddRange(coach, evaluator, hqEvaluator);
        _db.DailyReports.Add(new DailyReport { InstructorId = coach.Id, BranchId = 1, Subject = "درس", Content = "متن" });
        await _db.SaveChangesAsync();

        return (coach, evaluator, hqEvaluator, _db.DailyReports.Single().Id);
    }

    [Fact]
    public async Task SameBranchEvaluator_CannotEvaluateOwnBranch()
    {
        var (_, evaluator, _, reportId) = await SeedAsync();

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() => Service().CreateAsync(
            evaluator.Id, new CreateEvaluationRequest("report", reportId, "{}", null, "DRAFT", null)));

        Assert.Contains('ی', ex.Message);
        Assert.Empty(await _db.Evaluations.ToListAsync());
    }

    [Fact]
    public async Task SameBranchEvaluator_WithRegisteredException_IsAllowed()
    {
        var (_, evaluator, _, reportId) = await SeedAsync();
        // استثنای ثبت‌شدهٔ «تجمیع در ضرورت» (شفاف، با Reason)
        _db.EvaluatorBranches.Add(new EvaluatorBranch { EvaluatorId = evaluator.Id, BranchId = 1, Reason = "تجمیع در ضرورت" });
        await _db.SaveChangesAsync();

        var created = await Service().CreateAsync(
            evaluator.Id, new CreateEvaluationRequest("report", reportId, "{}", null, "DRAFT", null));

        Assert.Single(await _db.Evaluations.ToListAsync());
        Assert.Equal(evaluator.Id, created.EvaluatorId);
    }

    [Fact]
    public async Task AssignedEvaluator_CannotLeaveAssignedBranch()
    {
        var (_, _, hqEvaluator, reportId) = await SeedAsync();
        // تخصیص: فقط شعبۀ دو — گزارش شعبۀ یک خارج از دامنه است
        _db.EvaluatorBranches.Add(new EvaluatorBranch { EvaluatorId = hqEvaluator.Id, BranchId = 2 });
        await _db.SaveChangesAsync();

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() => Service().CreateAsync(
            hqEvaluator.Id, new CreateEvaluationRequest("report", reportId, "{}", null, "DRAFT", null)));

        Assert.Contains('ی', ex.Message);
        Assert.Empty(await _db.Evaluations.ToListAsync());
    }

    [Fact]
    public async Task AssignedEvaluator_InsideBranch_IsAllowed()
    {
        var (_, _, hqEvaluator, reportId) = await SeedAsync();
        _db.EvaluatorBranches.Add(new EvaluatorBranch { EvaluatorId = hqEvaluator.Id, BranchId = 1 });
        await _db.SaveChangesAsync();

        await Service().CreateAsync(
            hqEvaluator.Id, new CreateEvaluationRequest("report", reportId, "{}", null, "DRAFT", null));

        Assert.Single(await _db.Evaluations.ToListAsync());
    }

    [Fact]
    public async Task UnassignedEvaluator_KeepsLegacyScope_ExceptOwnBranch()
    {
        var (_, _, hqEvaluator, reportId) = await SeedAsync();

        // بدون تخصیث و بدون شعبهٔ خود → همان رفتار قبل (بدون شکستن دادهٔ موجود)
        var created = await Service().CreateAsync(
            hqEvaluator.Id, new CreateEvaluationRequest("report", reportId, "{}", null, "DRAFT", null));

        Assert.Equal("DRAFT", created.Status);
    }

    [Fact]
    public async Task InactiveExceptionRow_DoesNotOpenOwnBranch()
    {
        var (_, evaluator, _, reportId) = await SeedAsync();
        // استثنای غیرفعال = اثری ندارد؛ خودارزیابی همچنان مسدود است
        _db.EvaluatorBranches.Add(new EvaluatorBranch { EvaluatorId = evaluator.Id, BranchId = 1, Active = false });
        await _db.SaveChangesAsync();

        await Assert.ThrowsAsync<InvalidOperationException>(() => Service().CreateAsync(
            evaluator.Id, new CreateEvaluationRequest("report", reportId, "{}", null, "DRAFT", null)));

        Assert.Empty(await _db.Evaluations.ToListAsync());
    }
}
