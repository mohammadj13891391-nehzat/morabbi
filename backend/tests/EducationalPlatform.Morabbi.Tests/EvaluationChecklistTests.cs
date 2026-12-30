using System.Reflection;
using EducationalPlatform.Morabbi.API.Controllers;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using EducationalPlatform.Morabbi.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Moq;

namespace EducationalPlatform.Morabbi.Tests;

/// <summary>
/// چک‌لیست بازبین ارزیاب (قدم ۵ سند «أصول و روش گزارش‌نویسی»): ارزیابی فقط نمره نیست؛
/// ارزیاب چهار بخش گزارش را دستی تأیید می‌کند و «نقطۀ قوت» و «قابل بهبود» را می‌نویسد.
/// اصل کد: دادهٔ ساختگی نمی‌سازیم — یا JSON معتبر است و ذخیره می‌شود، یا با پیام فارسی رد می‌شود.
/// </summary>
public class EvaluationChecklistTests : IDisposable
{
    private readonly AppDbContext _db;

    public EvaluationChecklistTests()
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

    private EvaluationService Service() =>
        new(_db, new Mock<INotificationService>().Object, new Mock<INehzatHubClient>().Object, new Mock<IPointsService>().Object);

    private async Task<MorabbiUser> SeedEvaluatorAsync()
    {
        var user = new MorabbiUser
        {
            Name = "ارزیاب نمونه",
            Phone = $"0912{Random.Shared.Next(1000000, 9999999)}",
            Role = "evaluator"
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        return user;
    }

    private const string FullChecklist =
        "{\"sections\":{\"title\":true,\"summary\":true,\"body\":true,\"recommendations\":true},\"strengths\":\"دقت در مشاهده\",\"improvements\":\"خلاصه را کوتاه‌تر بنویس\"}";

    [Fact]
    public async Task Create_WithValidChecklist_StoresItVerbatim()
    {
        var evaluator = await SeedEvaluatorAsync();

        var created = await Service().CreateAsync(evaluator.Id, new CreateEvaluationRequest(
            "report", 42, "{}", null, "DRAFT", FullChecklist));

        Assert.Equal(FullChecklist, created.Checklist);
    }

    [Fact]
    public async Task Create_WithoutChecklist_KeepsColumnNull()
    {
        var evaluator = await SeedEvaluatorAsync();

        var created = await Service().CreateAsync(evaluator.Id, new CreateEvaluationRequest(
            "report", 42, "{}", "دیدگاه", "DRAFT", "   "));

        Assert.Null(created.Checklist);
    }

    [Theory]
    [InlineData("{oops")]                              // JSON خراب
    [InlineData("[1,2,3]")]                            // آرایه، نه شیء
    [InlineData("\"متن\"")]                            // رشته، نه شیء
    [InlineData("{\"sections\":[1,2]}")]               // sections باید مجموعهٔ بله/خیر باشد
    [InlineData("{\"strengths\":42}")]                 // متن باید رشته باشد
    [InlineData("{\"improvements\":true}")]            // متن باید رشته باشد
    public async Task Create_WithMalformedChecklist_IsRejectedWithPersianMessage(string json)
    {
        var evaluator = await SeedEvaluatorAsync();

        var ex = await Assert.ThrowsAsync<ArgumentException>(() => Service().CreateAsync(evaluator.Id,
            new CreateEvaluationRequest("report", 42, "{}", null, "DRAFT", json)));

        Assert.False(string.IsNullOrWhiteSpace(ex.Message));
        Assert.Contains('ی', ex.Message); // پیام برای کاربر فارسی است
        Assert.Empty(await _db.Evaluations.ToListAsync());
    }

    [Fact]
    public async Task Create_WithOversizedChecklist_IsRejected()
    {
        var evaluator = await SeedEvaluatorAsync();
        var huge = "{\"strengths\":\"" + new string('ب', 2100) + "\"}";

        await Assert.ThrowsAsync<ArgumentException>(() => Service().CreateAsync(evaluator.Id,
            new CreateEvaluationRequest("report", 42, "{}", null, "DRAFT", huge)));
    }

    [Fact]
    public async Task Update_WithChecklist_SavesIt_AndNullLeavesPreviousValue()
    {
        var evaluator = await SeedEvaluatorAsync();
        var service = Service();
        var created = await service.CreateAsync(evaluator.Id,
            new CreateEvaluationRequest("report", 7, "{}", null, "DRAFT", null));

        // «دیدگاه را عوض کردم، چک‌لیست را نفرستادم» → چک‌لیست قبلی باید بماند (قرارداد به‌روزرسانی جزئی)
        var withChecklist = await service.UpdateAsync(created.Id,
            new UpdateEvaluationRequest(null, "بازبین شد", null, FullChecklist));
        Assert.Equal(FullChecklist, withChecklist.Checklist);

        var commentOnly = await service.UpdateAsync(created.Id,
            new UpdateEvaluationRequest(null, "دیدگاه دوم", null, null));
        Assert.Equal("دیدگاه دوم", commentOnly.OverallComment);
        Assert.Equal(FullChecklist, commentOnly.Checklist);
    }

    [Fact]
    public async Task Update_WithMalformedChecklist_KeepsStoredValue()
    {
        var evaluator = await SeedEvaluatorAsync();
        var service = Service();
        var created = await service.CreateAsync(evaluator.Id,
            new CreateEvaluationRequest("report", 8, "{}", null, "DRAFT", FullChecklist));

        await Assert.ThrowsAsync<ArgumentException>(() => service.UpdateAsync(created.Id,
            new UpdateEvaluationRequest(null, null, null, "{bad")));

        var reloaded = await _db.Evaluations.AsNoTracking().SingleAsync(e => e.Id == created.Id);
        Assert.Equal(FullChecklist, reloaded.Checklist);
    }

    [Fact]
    public async Task Summary_ExposesChecklistSoFrontendCanRenderIt()
    {
        var evaluator = await SeedEvaluatorAsync();
        var service = Service();
        await service.CreateAsync(evaluator.Id,
            new CreateEvaluationRequest("report", 9, "{}", null, "DRAFT", FullChecklist));

        var summary = await service.GetSummaryAsync("report", 9);

        var dto = Assert.Single(summary.Evaluations);
        Assert.NotNull(dto.Checklist);
        Assert.Contains("recommendations", dto.Checklist);
    }

    [Fact]
    public void ChecklistEndpoints_StayRestrictedToReviewers()
    {
        // چک‌لیست بخشی از خودِ ارزیابی است؛ مربی نباید بتواند ارزیابِ خودش باشد.
        var roles = typeof(EvaluationController)
            .GetMethods(BindingFlags.Public | BindingFlags.Instance)
            .Where(m => m.Name is "Create" or "Update")
            .Select(m => m.GetCustomAttribute<AuthorizeAttribute>()?.Roles)
            .ToList();

        Assert.Equal(2, roles.Count);
        Assert.All(roles, r => Assert.Contains("evaluator", r ?? string.Empty));
    }

    [Fact]
    public void EvaluationDto_CarriesChecklistColumn()
    {
        Assert.Contains("Checklist", typeof(EvaluationDto).GetProperties().Select(p => p.Name));
    }

    private const string EmptyTextChecklist =
        "{\"sections\":{\"title\":true},\"strengths\":\"\",\"improvements\":\"\"}";

    [Fact]
    public async Task Finalize_WithChecklistButNoText_IsRejected_()
    {
        var evaluator = await SeedEvaluatorAsync();

        var ex = await Assert.ThrowsAsync<ArgumentException>(() => Service().CreateAsync(evaluator.Id,
            new CreateEvaluationRequest("report", 5, "{}", null, "FINAL", EmptyTextChecklist)));

        Assert.Contains('ی', ex.Message);
        Assert.Empty(await _db.Evaluations.ToListAsync());
    }

    [Fact]
    public async Task Finalize_WithoutChecklist_IsAllowed_()
    {
        var evaluator = await SeedEvaluatorAsync();

        var created = await Service().CreateAsync(evaluator.Id,
            new CreateEvaluationRequest("report", 6, "{}", "فقط دیدگاه", "FINAL", null));

        Assert.Equal("FINAL", created.Status);
        Assert.Null(created.Checklist);
    }

    [Fact]
    public async Task Finalize_WithAtLeastOneText_IsStored_()
    {
        var evaluator = await SeedEvaluatorAsync();
        var onlyStrengths =
            "{\"sections\":{\"body\":true},\"strengths\":\"دقت در مشاهده\",\"improvements\":\"\"}";

        var created = await Service().CreateAsync(evaluator.Id,
            new CreateEvaluationRequest("report", 7, "{}", null, "FINAL", onlyStrengths));

        Assert.Equal("FINAL", created.Status);
        Assert.NotNull(created.Checklist);
    }

    [Fact]
    public async Task Update_TransitionToFinalWithEmptyText_IsRejected_AndDraftPreserved_()
    {
        var evaluator = await SeedEvaluatorAsync();
        var service = Service();
        var draft = await service.CreateAsync(evaluator.Id,
            new CreateEvaluationRequest("report", 9, "{}", null, "DRAFT", EmptyTextChecklist));

        await Assert.ThrowsAsync<ArgumentException>(() => service.UpdateAsync(draft.Id,
            new UpdateEvaluationRequest(null, null, "FINAL", null)));

        var reloaded = await _db.Evaluations.AsNoTracking().SingleAsync(e => e.Id == draft.Id);
        Assert.Equal("DRAFT", reloaded.Status);
    }

    [Fact]
    public async Task Update_ExistingFinalCommentOnly_StillAllowed_()
    {
        var evaluator = await SeedEvaluatorAsync();
        var service = Service();
        var finalized = await service.CreateAsync(evaluator.Id,
            new CreateEvaluationRequest("report", 10, "{}", null, "FINAL", FullChecklist));

        var updated = await service.UpdateAsync(finalized.Id,
            new UpdateEvaluationRequest(null, "دیدگاه تکمیلی", null, null));

        Assert.Equal("دیدگاه تکمیلی", updated.OverallComment);
        Assert.Equal("FINAL", updated.Status);
    }
}
