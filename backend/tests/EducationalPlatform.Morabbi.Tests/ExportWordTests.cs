using System.IO.Compression;
using System.Text;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using EducationalPlatform.Morabbi.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace EducationalPlatform.Morabbi.Tests;

/// <summary>خروجی Word گزارش (بازخورد #55): سند docx معتبر، متن گزارش، پاراگراف RTL و escape کردن XML.</summary>
public class ExportWordTests : IDisposable
{
    private readonly AppDbContext _db;

    public ExportWordTests()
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

    private async Task<int> SeedReportAsync()
    {
        _db.Branches.Add(new Branch { Name = "شعبه تست", Code = "T1" });
        _db.Users.Add(new MorabbiUser { Name = "مربی تست", Phone = "09120000099" });
        await _db.SaveChangesAsync();

        var report = new DailyReport
        {
            Subject = "درس قرآن",
            Content = "متن بدنه گزارش با <علامت> و & ویژه",
            Summary = "خلاصه تست",
            Date = DateTime.Today,
            Status = "FINAL",
            InstructorId = _db.Users.First().Id,
            BranchId = _db.Branches.First().Id
        };
        _db.DailyReports.Add(report);
        await _db.SaveChangesAsync();
        return report.Id;
    }

    [Fact]
    public async Task GetReportWordAsync_ReturnsValidDocx_WithReportContent()
    {
        var id = await SeedReportAsync();
        var svc = new ExportService(_db, NullLogger<ExportService>.Instance);

        var file = await svc.GetReportWordAsync(id);

        Assert.Equal("application/vnd.openxmlformats-officedocument.wordprocessingml.document", file.ContentType);
        Assert.EndsWith(".docx", file.FileName);

        using var zip = new ZipArchive(new MemoryStream(file.Content), ZipArchiveMode.Read);
        Assert.NotNull(zip.GetEntry("[Content_Types].xml"));
        Assert.NotNull(zip.GetEntry("_rels/.rels"));
        using var sr = new StreamReader(zip.GetEntry("word/document.xml")!.Open(), Encoding.UTF8);
        var doc = sr.ReadToEnd();

        Assert.Contains("درس قرآن", doc);
        Assert.Contains("متن بدنه گزارش", doc);
        Assert.Contains("<w:bidi/>", doc);
        Assert.Contains("&lt;علامت&gt;", doc);
        Assert.Contains("&amp;", doc);
    }

    [Fact]
    public async Task GetReportWordAsync_MissingReport_Throws()
    {
        var svc = new ExportService(_db, NullLogger<ExportService>.Instance);
        await Assert.ThrowsAsync<KeyNotFoundException>(() => svc.GetReportWordAsync(999));
    }
}
