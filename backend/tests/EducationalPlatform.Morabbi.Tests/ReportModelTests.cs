using System.Text.Json;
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
/// گنجینۀ گزارش‌ها (قدم ۴): علامت «گزارش الگو» را فقط مدیر می‌زند، نویسنده اعلان می‌گیرد،
/// و گنجینه فقط گزارش‌های الگو را برمی‌گرداند. برخلاف گنجینۀ طرح‌ها، خواندن گنجینۀ
/// گزارش هم فقط برای مدیران است — گزارش، نام متربی و جزئیات حلقه را دارد.
/// </summary>
public class ReportModelTests : IDisposable
{
    private static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web);

    private const string ManagerRoles = "branch_manager,branch_exec_manager,manager,admin";

    private readonly AppDbContext _db;
    private readonly Mock<INotificationService> _notifications = new();

    public ReportModelTests()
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

    private DailyReportService Service() =>
        new(_db, _notifications.Object, new Mock<INehzatHubClient>().Object, new Mock<IPointsService>().Object);

    private async Task<MorabbiUser> SeedCoachAsync()
    {
        if (!await _db.Branches.AnyAsync())
        {
            _db.Branches.Add(new Branch { Name = "شعبه تست", Code = "T1" });
        }
        var coach = new MorabbiUser
        {
            Name = "مربی الگو",
            Phone = $"0912{Random.Shared.Next(1000000, 9999999)}",
            Role = "coach",
            BranchId = 1
        };
        _db.Users.Add(coach);
        await _db.SaveChangesAsync();
        return coach;
    }

    private async Task<(MorabbiUser coach, DailyReport report)> SeedReportAsync(string subject = "گزارش توکل")
    {
        var coach = await SeedCoachAsync();
        var request = JsonSerializer.Deserialize<CreateDailyReportRequest>(
            $"{{\"subject\":\"{subject}\"}}", Web)!;
        return (coach, await Service().CreateAsync(coach.Id, request));
    }

    [Fact]
    public async Task ToggleModel_On_MarksReportAndNotifiesAuthor()
    {
        var (coach, report) = await SeedReportAsync();

        var updated = await Service().ToggleModelAsync(report.Id, "خلاصه‌اش کوتاه و توصیه‌هایش کاربردی است", coach.Id);

        Assert.True(updated.IsModel);
        Assert.Equal("خلاصه‌اش کوتاه و توصیه‌هایش کاربردی است", updated.ModelNote);
        _notifications.Verify(
            n => n.CreateAsync(coach.Id, "report_model", It.IsAny<string>(), It.IsAny<string>(), null),
            Times.Once);
    }

    [Fact]
    public async Task ToggleModel_Twice_RemovesFlagAndClearsNote()
    {
        var (coach, report) = await SeedReportAsync();
        var service = Service();

        await service.ToggleModelAsync(report.Id, "الگو", coach.Id);
        var off = await service.ToggleModelAsync(report.Id, null, coach.Id);

        Assert.False(off.IsModel);
        Assert.Null(off.ModelNote);
    }

    [Fact]
    public async Task GetModels_ReturnsOnlyFlaggedReports()
    {
        var (coach, report) = await SeedReportAsync();
        var service = Service();
        var other = await SeedReportAsync("گزارش عادی");

        await service.ToggleModelAsync(report.Id, null, coach.Id);

        var models = await service.GetModelsAsync();
        var flagged = Assert.Single(models);
        Assert.Equal(report.Id, flagged.Id);
        Assert.NotEqual(other.report.Id, flagged.Id);
    }

    [Fact]
    public async Task ToggleModel_UnknownId_Throws()
    {
        await Assert.ThrowsAsync<KeyNotFoundException>(() => Service().ToggleModelAsync(999999, null, 1));
    }

    /// <summary>تصمیم کاربر: گنجینۀ گزارش «فقط برای مدیران» — فهرست و علامت‌زنی هر دو.</summary>
    [Theory]
    [InlineData(nameof(ReportController.GetModels))]
    [InlineData(nameof(ReportController.ToggleModel))]
    public void ModelEndpoints_AreRestrictedToManagers(string action)
    {
        var method = typeof(ReportController).GetMethod(action)!;
        var authorize = method.GetCustomAttribute<AuthorizeAttribute>();

        Assert.NotNull(authorize);
        Assert.Equal(ManagerRoles, authorize!.Roles);
        var roles = (authorize.Roles ?? string.Empty).Split(',');
        Assert.DoesNotContain("coach", roles);
        Assert.DoesNotContain("evaluator", roles);
    }

    /// <summary>مربی نباید بتواند از راه payload خودش را الگو کند (IsModel در DTO ورودی نیست).</summary>
    [Fact]
    public void ReportPayloads_HaveNoModelFlag()
    {
        foreach (var dtoType in new[] { typeof(CreateDailyReportRequest), typeof(UpdateDailyReportRequest) })
        {
            Assert.Null(dtoType.GetProperty("IsModel"));
            Assert.Null(dtoType.GetProperty("ModelNote"));
        }
    }
}
