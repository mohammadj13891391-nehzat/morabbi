using System.Text.Json;
using System.Text.Json.Nodes;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Application.Serialization;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using EducationalPlatform.Morabbi.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Moq;

namespace EducationalPlatform.Morabbi.Tests;

/// <summary>
/// فیلدهای لیستی (اهداف / ارجاعات / منابع / سطوح روبریک) در دیتابیس «رشتهٔ JSON» هستند.
/// این تست‌ها مطمئن می‌شوند API هم آرایهٔ واقعی و هم متن آزاد را می‌پذیرد
/// و همیشه مقدار معتبر JSON در دیتابیس ذخیره می‌شود (نه رشتهٔ نامعتبر که در UI «—» شود).
/// </summary>
public class JsonListTests : IDisposable
{
    private static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web);

    private readonly AppDbContext _db;

    public JsonListTests()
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

    // ===== JsonList.Normalize =====

    [Theory]
    [InlineData(null, "[]")]
    [InlineData("", "[]")]
    [InlineData("   ", "[]")]
    [InlineData("[]", "[]")]
    [InlineData("[\"a\",\"b\"]", "[\"a\",\"b\"]")]
    [InlineData("[\" a \",\"\",\"b\"]", "[\"a\",\"b\"]")]
    [InlineData("[\"a\",\"a\"]", "[\"a\"]")]
    [InlineData("[\"a\",null,\"b\"]", "[\"a\",\"b\"]")]
    [InlineData("a، b", "[\"a\",\"b\"]")]
    [InlineData("a, b ; c", "[\"a\",\"b\",\"c\"]")]
    [InlineData("توکل یعنی گره کف را بستن", "[\"توکل یعنی گره کف را بستن\"]")]
    [InlineData("[a، b", "[\"a\",\"b\"]")]
    [InlineData("\"a، b\"", "[\"a\",\"b\"]")]
    [InlineData("123", "[\"123\"]")]
    [InlineData("[\"a\",2]", "[\"a\",\"2\"]")]
    public void Normalize_ReturnsCanonicalJsonArray(string? raw, string expected)
    {
        Assert.Equal(expected, JsonList.Normalize(raw));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("a، b")]
    [InlineData("[\"a\",\"b\"]")]
    [InlineData("متن آزاد با، ویرگول")]
    [InlineData("[شکسته")]
    public void Normalize_IsIdempotent(string? raw)
    {
        var once = JsonList.Normalize(raw);
        Assert.Equal(once, JsonList.Normalize(once));
        Assert.NotNull(JsonNode.Parse(once));
    }

    // ===== JsonList.ToDisplay =====

    [Theory]
    [InlineData(null, "")]
    [InlineData("", "")]
    [InlineData("[]", "")]
    [InlineData("[\"a\",\"b\"]", "a، b")]
    [InlineData("سلام", "سلام")]
    [InlineData("\"x\"", "x")]
    [InlineData("[\"a\",2]", "a، 2")]
    public void ToDisplay_IsHumanReadable(string? raw, string expected)
    {
        Assert.Equal(expected, JsonList.ToDisplay(raw));
    }

    // ===== Converter روی DTOها (همان مسیری که ASP.NET Core binding طی می‌کند) =====

    [Fact]
    public void LessonPlanRequest_AcceptsRealJsonArray()
    {
        const string json = """
            {"title":"طرح توکل","objectives":["تعریف توکل","نمونه‌ها"],
             "quranRefs":["۳:۱","۲:۲"],"hadithRefs":["گره کف"],"sources":"تفسیر نمونه"}
            """;

        var request = JsonSerializer.Deserialize<CreateLessonPlanRequest>(json, Web)!;

        Assert.Equal("""["تعریف توکل","نمونه‌ها"]""", request.Objectives);
        Assert.Equal("""["۳:۱","۲:۲"]""", request.QuranRefs);
        Assert.Equal("""["گره کف"]""", request.HadithRefs);
        Assert.Equal("""["تفسیر نمونه"]""", request.Sources);
    }

    [Fact]
    public void LessonPlanRequest_AcceptsFreeText()
    {
        const string json = """{"title":"طرح","objectives":"الف، ب , ج"}""";

        var request = JsonSerializer.Deserialize<CreateLessonPlanRequest>(json, Web)!;

        Assert.Equal("""["الف","ب","ج"]""", request.Objectives);
    }

    [Fact]
    public void LessonPlanRequest_LeavesAbsentFieldsNull()
    {
        var request = JsonSerializer.Deserialize<CreateLessonPlanRequest>("""{"title":"طرح"}""", Web)!;

        Assert.Null(request.Objectives);
        Assert.Null(request.QuranRefs);
    }

    [Fact]
    public void UpdateLessonPlanRequest_AcceptsRealJsonArray()
    {
        var request = JsonSerializer.Deserialize<UpdateLessonPlanRequest>(
            """{"quranRefs":["۱:۱"],"sources":["منابع","تفسیر"]}""", Web)!;

        Assert.Equal("""["۱:۱"]""", request.QuranRefs);
        Assert.Equal("""["منابع","تفسیر"]""", request.Sources);
    }

    [Fact]
    public void ReportRequest_AcceptsRealJsonArray()
    {
        var request = JsonSerializer.Deserialize<CreateDailyReportRequest>(
            """{"subject":"گزارش","quranRefs":["۱:۱","۲:۲"],"hadithRefs":"حدیث الف، حدیث ب"}""", Web)!;

        Assert.Equal("""["۱:۱","۲:۲"]""", request.QuranRefs);
        Assert.Equal("""["حدیث الف","حدیث ب"]""", request.HadithRefs);
    }

    [Fact]
    public void CriterionRequest_AcceptsFreeTextRubricLevels()
    {
        var request = JsonSerializer.Deserialize<CreateEvaluationCriterionRequest>(
            """{"type":"report","title":"دقت","weight":5,"rubricLevels":"خیلی خوب، خوب، ضعیف"}""", Web)!;

        Assert.Equal("""["خیلی خوب","خوب","ضعیف"]""", request.RubricLevels);
    }

    [Fact]
    public void ListField_SerializesBackAsString()
    {
        var request = JsonSerializer.Deserialize<CreateLessonPlanRequest>(
            """{"title":"طرح","objectives":["a","b"]}""", Web)!;

        var output = JsonSerializer.Serialize(request, Web);

        // خروجی HTTP کوته‌نویسی‌های \u0022 دارد (encoder پیش‌فرض Web) — JSON.parse فرانت آن را می‌فهمد
        Assert.Contains("\"objectives\":\"[\\u0022a\\u0022,\\u0022b\\u0022]\"", output);
    }

    // ===== سرویس‌ها =====

    [Fact]
    public async Task LessonPlanService_CreateAsync_StoresCanonicalJson()
    {
        var user = await SeedUserAsync();
        var service = CreateLessonPlanService();
        var request = JsonSerializer.Deserialize<CreateLessonPlanRequest>(
            $$"""
            {"title":"طرح توکل","objectives":["تعریف توکل","نمونه‌ها"],
             "quranRefs":"۳:۱، ۲:۲","hadithRefs":[],"sources":null,"status":"SUBMITTED"}
            """, Web)!;

        var plan = await service.CreateAsync(user.Id, request);

        Assert.Equal("""["تعریف توکل","نمونه‌ها"]""", plan.Objectives);
        Assert.Equal("""["۳:۱","۲:۲"]""", plan.QuranRefs);
        Assert.Equal("[]", plan.HadithRefs);
        Assert.Equal("[]", plan.Sources);
        Assert.Contains("نمونه‌ها", JsonList.ToItems(plan.Objectives));
    }

    [Fact]
    public async Task LessonPlanService_UpdateAsync_NormalizesIncomingValue()
    {
        var user = await SeedUserAsync();
        var service = CreateLessonPlanService();
        var created = await service.CreateAsync(user.Id,
            JsonSerializer.Deserialize<CreateLessonPlanRequest>("""{"title":"طرح"}""", Web)!);

        var update = JsonSerializer.Deserialize<UpdateLessonPlanRequest>(
            """{"objectives":["هدف جدید"]}""", Web)!;
        var updated = await service.UpdateAsync(created.Id, update, user.Id);

        Assert.Equal("""["هدف جدید"]""", updated.Objectives);
    }

    [Fact]
    public async Task LessonPlanService_KeepsStoredValueWhenFieldIsAbsent()
    {
        var user = await SeedUserAsync();
        var service = CreateLessonPlanService();
        var created = await service.CreateAsync(user.Id,
            JsonSerializer.Deserialize<CreateLessonPlanRequest>(
                """{"title":"طرح","objectives":["حفظ شود"]}""", Web)!);

        var update = JsonSerializer.Deserialize<UpdateLessonPlanRequest>("""{"grade":"هفتم"}""", Web)!;
        var updated = await service.UpdateAsync(created.Id, update, user.Id);

        Assert.Equal("""["حفظ شود"]""", updated.Objectives);
        Assert.Equal("هفتم", updated.Grade);
    }

    [Fact]
    public async Task DailyReportService_CreateAsync_StoresCanonicalJson()
    {
        var user = await SeedUserAsync();
        var service = new DailyReportService(
            _db,
            new Mock<INotificationService>().Object,
            new Mock<INehzatHubClient>().Object,
            new Mock<IPointsService>().Object);
        var request = JsonSerializer.Deserialize<CreateDailyReportRequest>(
            """{"subject":"گزارش جلسه","quranRefs":["۱:۱"],"hadithRefs":"حدیث"}""", Web)!;

        var report = await service.CreateAsync(user.Id, request);

        Assert.Equal("""["۱:۱"]""", report.QuranRefs);
        Assert.Equal("""["حدیث"]""", report.HadithRefs);
    }

    [Fact]
    public async Task LessonPlanPdf_UsesDisplayTextNotRawJson()
    {
        var user = await SeedUserAsync();
        var planService = CreateLessonPlanService();
        var plan = await planService.CreateAsync(user.Id,
            JsonSerializer.Deserialize<CreateLessonPlanRequest>(
                """{"title":"طرح","objectives":["تعریف توکل","نمونه‌ها"]}""", Web)!);

        // همان چیزی که در PDF چاپ می‌شود
        Assert.Equal("تعریف توکل، نمونه‌ها", JsonList.ToDisplay(plan.Objectives));
        Assert.DoesNotContain("[\"", JsonList.ToDisplay(plan.Objectives));
    }

    // ===== helpers =====

    private LessonPlanService CreateLessonPlanService() =>
        new(_db, new Mock<INotificationService>().Object, new Mock<IPointsService>().Object);

    private async Task<MorabbiUser> SeedUserAsync()
    {
        var user = new MorabbiUser
        {
            Name = "مربی تست",
            Phone = $"0912{Random.Shared.Next(1000000, 9999999)}",
            Role = "coach",
            BranchId = 1
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        return user;
    }
}
