using System.Text.Json;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using EducationalPlatform.Morabbi.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Moq;

namespace EducationalPlatform.Morabbi.Tests;

/// <summary>
/// گنجینۀ طرح‌ها (بازخورد #۷ — «طرح خوب بقیه را ببینم»):
/// علامت «طرح الگو» فقط با تأیید مدیر زده می‌شود، نویسنده اعلان می‌گیرد،
/// و گنجینه فقط طرح‌های الگو را برمی‌گرداند.
/// </summary>
public class LessonPlanModelTests : IDisposable
{
    private static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web);

    private readonly AppDbContext _db;
    private readonly Mock<INotificationService> _notifications = new();

    public LessonPlanModelTests()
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

    private LessonPlanService Service() =>
        new(_db, _notifications.Object, new Mock<IPointsService>().Object);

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

    private async Task<(MorabbiUser coach, LessonPlan plan)> SeedPlanAsync()
    {
        var coach = await SeedCoachAsync();

        var service = Service();
        var plan = await service.CreateAsync(coach.Id,
            JsonSerializer.Deserialize<CreateLessonPlanRequest>(
                """{"title":"طرح توکل","subject":"توکل"}""", Web)!);
        return (coach, plan);
    }

    [Fact]
    public async Task ToggleModel_On_MarksPlanAndNotifiesAuthor()
    {
        var (coach, plan) = await SeedPlanAsync();

        var updated = await Service().ToggleModelAsync(plan.Id, "جمع‌بندی‌اش عالی است", coach.Id);

        Assert.True(updated.IsModel);
        Assert.Equal("جمع‌بندی‌اش عالی است", updated.ModelNote);
        _notifications.Verify(
            n => n.CreateAsync(coach.Id, "plan_model", It.IsAny<string>(), It.IsAny<string>(), null),
            Times.Once);
    }

    [Fact]
    public async Task ToggleModel_Twice_RemovesFlagAndClearsNote()
    {
        var (coach, plan) = await SeedPlanAsync();
        var service = Service();

        await service.ToggleModelAsync(plan.Id, "الگو", coach.Id);
        var off = await service.ToggleModelAsync(plan.Id, null, coach.Id);

        Assert.False(off.IsModel);
        Assert.Null(off.ModelNote);
    }

    [Fact]
    public async Task GetModels_ReturnsOnlyFlaggedPlans()
    {
        var (coach, plan) = await SeedPlanAsync();
        var service = Service();
        var other = await service.CreateAsync(coach.Id,
            JsonSerializer.Deserialize<CreateLessonPlanRequest>(
                """{"title":"طرح عادی","subject":"عدالت"}""", Web)!);

        await service.ToggleModelAsync(plan.Id, null, coach.Id);

        var models = await service.GetModelsAsync();
        Assert.Single(models);
        Assert.Equal(plan.Id, models[0].Id);
        Assert.NotEqual(other.Id, models[0].Id);
    }

    [Fact]
    public async Task ToggleModel_UnknownId_Throws()
    {
        await Assert.ThrowsAsync<KeyNotFoundException>(() => Service().ToggleModelAsync(999999, null, 1));
    }
}
