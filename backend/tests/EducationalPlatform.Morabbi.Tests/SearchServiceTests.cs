using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using EducationalPlatform.Morabbi.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Moq;

namespace EducationalPlatform.Morabbi.Tests;

public class SearchServiceTests : IDisposable
{
    private readonly AppDbContext _db;
    private readonly TarbiyatiService _service;

    public SearchServiceTests()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        _db = new AppDbContext(options);
        var notificationMock = new Mock<INotificationService>();
        _service = new TarbiyatiService(_db, notificationMock.Object);
    }

    public void Dispose()
    {
        _db.Database.EnsureDeleted();
        _db.Dispose();
    }

    // ===== Quran Verse Search =====
    // Quran verse search uses in-memory filtering (NormalizeArabic + Contains),
    // so it works correctly with the InMemory EF provider.

    [Fact]
    public async Task SearchQuranVerses_MatchesArabicText()
    {
        _db.QuranVerses.Add(new QuranVerse
        {
            Surah = "الفاتحة",
            VerseNo = 1,
            TextAr = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
            TextFa = "به نام خداوند بخشنده مهربان"
        });
        _db.QuranVerses.Add(new QuranVerse
        {
            Surah = "البقرة",
            VerseNo = 1,
            TextAr = "الم",
            TextFa = "آلم"
        });
        await _db.SaveChangesAsync();

        var results = await _service.SearchQuranVersesAsync("اللَّه");
        Assert.Single(results);
        Assert.Equal("الفاتحة", results[0].Surah);
    }

    [Fact]
    public async Task SearchQuranVerses_MatchesSurahName()
    {
        _db.QuranVerses.Add(new QuranVerse
        {
            Surah = "النصر",
            VerseNo = 1,
            TextAr = "إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ",
            TextFa = null
        });
        _db.QuranVerses.Add(new QuranVerse
        {
            Surah = "الفلق",
            VerseNo = 1,
            TextAr = "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ",
            TextFa = null
        });
        await _db.SaveChangesAsync();

        var results = await _service.SearchQuranVersesAsync("النصر");
        Assert.Single(results);
        Assert.Equal("النصر", results[0].Surah);
    }

    [Fact]
    public async Task SearchQuranVerses_NormalizesArabic_Diacritics()
    {
        _db.QuranVerses.Add(new QuranVerse
        {
            Surah = "الفاتحة",
            VerseNo = 2,
            TextAr = "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ",
            TextFa = null
        });
        await _db.SaveChangesAsync();

        var results = await _service.SearchQuranVersesAsync("الحمد");
        Assert.Single(results);
        Assert.Equal(2, results[0].VerseNo);
    }

    [Fact]
    public async Task SearchQuranVerses_EmptyQuery_ReturnsEmpty()
    {
        _db.QuranVerses.Add(new QuranVerse
        {
            Surah = "الفاتحة",
            VerseNo = 1,
            TextAr = "بِسْمِ اللَّهِ",
            TextFa = null
        });
        await _db.SaveChangesAsync();

        var results = await _service.SearchQuranVersesAsync("");
        Assert.Empty(results);

        var results2 = await _service.SearchQuranVersesAsync("   ");
        Assert.Empty(results2);
    }

    [Fact]
    public async Task SearchQuranVerses_TakeLimitsResults()
    {
        for (int i = 1; i <= 5; i++)
        {
            _db.QuranVerses.Add(new QuranVerse
            {
                Surah = "الفاتحة",
                VerseNo = i,
                TextAr = $"اللَّهُ verse {i}",
                TextFa = null
            });
        }
        await _db.SaveChangesAsync();

        var results = await _service.SearchQuranVersesAsync("اللَّهُ", take: 2);
        Assert.Equal(2, results.Count);
    }

    [Fact]
    public async Task SearchQuranVerses_MatchesTextFa()
    {
        _db.QuranVerses.Add(new QuranVerse
        {
            Surah = "الفاتحة",
            VerseNo = 1,
            TextAr = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
            TextFa = "به نام خداوند بخشنده مهربان"
        });
        await _db.SaveChangesAsync();

        var results = await _service.SearchQuranVersesAsync("بخشنده");
        Assert.Single(results);
    }

    [Fact]
    public async Task SearchQuranVerses_MatchesTopic()
    {
        _db.QuranVerses.Add(new QuranVerse
        {
            Surah = "النور",
            VerseNo = 35,
            TextAr = "اللَّهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ",
            TextFa = null,
            Topic = "نور"
        });
        await _db.SaveChangesAsync();

        var results = await _service.SearchQuranVersesAsync("نور");
        Assert.Single(results);
        Assert.Equal("النور", results[0].Surah);
    }

    [Fact]
    public async Task SearchQuranVerses_NoMatch_ReturnsEmpty()
    {
        _db.QuranVerses.Add(new QuranVerse
        {
            Surah = "الفاتحة",
            VerseNo = 1,
            TextAr = "بِسْمِ اللَّهِ",
            TextFa = null
        });
        await _db.SaveChangesAsync();

        var results = await _service.SearchQuranVersesAsync("زبیب");
        Assert.Empty(results);
    }

    // ===== Hadith CRUD (supports search) =====
    // NOTE: The hadith search uses EF.Functions.Like + SetCommandTimeout which the
    // InMemory EF provider does not support. Full LIKE testing requires SQL Server.
    // These tests verify the data operations that the search endpoints depend on.

    [Fact]
    public async Task Hadith_CrudOperations_Work()
    {
        var created = await _service.CreateHadithAsync(new CreateHadithRequest("الكافي", "عن أبي عبدالله", "هذا نص عربي", "این متن فارسی", "دعا"));
        Assert.Equal("الكافي", created.Source);
        Assert.Equal("عن أبي عبدالله", created.Narrator);

        var updated = await _service.UpdateHadithAsync(created.Id, new UpdateHadithRequest("نورالثقلین", null, null, null, null));
        Assert.Equal("نورالثقلین", updated.Source);

        var all = await _service.GetHadithsAsync();
        Assert.Single(all);

        await _service.DeleteHadithAsync(created.Id);
        Assert.Empty(await _service.GetHadithsAsync());
    }

    [Fact]
    public async Task Hadith_GetById_ReturnsCorrectRecord()
    {
        await _service.CreateHadithAsync(new CreateHadithRequest("الكافي", "عن الامام", "نص", "متن", "حکمت"));
        var all = await _service.GetHadithsAsync();
        var id = all[0].Id;

        var found = await _service.GetHadithAsync(id);
        Assert.NotNull(found);
        Assert.Equal("الكافي", found!.Source);
    }

    [Fact]
    public async Task Hadith_GetById_NotFound_ReturnsNull()
    {
        var result = await _service.GetHadithAsync(999);
        Assert.Null(result);
    }

    [Fact]
    public async Task Hadith_GetAll_Paging_Works()
    {
        for (int i = 1; i <= 5; i++)
        {
            await _service.CreateHadithAsync(new CreateHadithRequest($"کتاب {i}", "راوی", "نص", "متن", null));
        }

        var page1 = await _service.GetHadithsAsync(skip: 0, take: 2);
        Assert.Equal(2, page1.Count);

        var page2 = await _service.GetHadithsAsync(skip: 2, take: 2);
        Assert.Equal(2, page2.Count);

        var all = await _service.GetHadithsAsync();
        Assert.Equal(5, all.Count);
    }
}
