using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using EducationalPlatform.Morabbi.Infrastructure.Seeders;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.API.Controllers;

/// <summary>
/// Admin-only endpoints for managing reference books meta + rebuilding the
/// Meilisearch indexes. Nothing here touches existing application tables;
/// the only writes are Ref_Books meta rows + Meili documents.
/// </summary>
[ApiController]
[Route("api/admin")]
public class AdminReferenceController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IConfiguration _config;
    private readonly ILogger<AdminReferenceController> _log;

    public AdminReferenceController(AppDbContext db, IConfiguration config, ILogger<AdminReferenceController> log)
    {
        _db = db;
        _config = config;
        _log = log;
    }

    [Authorize(Roles = "admin")]
    [HttpPost("import-reference-books")]
    public async Task<IActionResult> Import()
    {
        var importer = new ReferenceBookImporter(_db, _config);
        var (books, volumes) = await importer.ImportAllAsync();
        _log.LogInformation("Scanned reference books meta: {Books} books, {Volumes} volumes", books, volumes);
        return Ok(new { books, volumes });
    }

    [Authorize(Roles = "admin")]
    [HttpGet("reference-books")]
    public async Task<IActionResult> ListBooks([FromQuery] int take = 100)
    {
        var books = await _db.RefBooks
            .OrderBy(b => b.Id)
            .Take(Math.Clamp(take, 1, 500))
            .Select(b => new
            {
                b.Id, b.ExternalRef, b.Title, b.Source, b.TextPath,
                b.ChunkCount, b.Volume, b.CreatedAt, b.UpdatedAt
            })
            .ToListAsync();
        return Ok(books);
    }

    /// <summary>
    /// Rebuild Meilisearch indexes.
    /// scope=core  → Quran verses + Hadiths (fast, small)
    /// scope=books → Reference books from disk, streamed in chunks.
    ///               Use skip/take to page through books across requests.
    /// scope=all   → core + first page of books.
    /// </summary>
    [Authorize(Roles = "admin")]
    [HttpPost("meili-index")]
    public async Task<IActionResult> BuildMeiliIndex(
        [FromQuery] string scope = "core",
        [FromQuery] string? source = null,
        [FromQuery] int skip = 0,
        [FromQuery] int take = 25,
        [FromQuery] int chunkWords = 400,
        CancellationToken ct = default)
    {
        var baseUri = _config["Meili:BaseUrl"] ?? "http://localhost:7700";
        using var http = new HttpClient { BaseAddress = new Uri(baseUri), Timeout = TimeSpan.FromSeconds(120) };

        // Health check — do not modify anything if Meili is down.
        try
        {
            var health = await http.GetAsync("/health", ct);
            if (health.StatusCode != System.Net.HttpStatusCode.OK)
                return StatusCode(503, new { error = "Meili not running", hint = @"Run: powershell scripts\meili.ps1 start" });
        }
        catch (Exception ex)
        {
            return StatusCode(503, new { error = "Meili unreachable: " + ex.Message, hint = @"Run: powershell scripts\meili.ps1 start" });
        }

        // Ensure indexes exist with an explicit primary key ("id") — otherwise
        // Meili's inference fails because refId/bookId also end with "id".
        foreach (var idx in new[] { "quran", "hadiths", "books" })
        {
            await EnsureIndexAsync(http, idx, ct);
        }

        scope = (scope ?? "core").ToLowerInvariant();
        int coreQuran = 0, coreHadith = 0, bookChunks = 0, booksDone = 0, totalBooks = 0, nextSkip = skip;

        if (scope is "core" or "all")
        {
            (coreQuran, coreHadith) = await IndexCoreAsync(http, ct);
        }

        if (scope is "books" or "all")
        {
            chunkWords = Math.Clamp(chunkWords, 100, 2000);
            var q = _db.RefBooks.AsQueryable();
            if (!string.IsNullOrWhiteSpace(source)) q = q.Where(b => b.Source == source);
            totalBooks = await q.CountAsync(ct);
            var books = await q.OrderBy(b => b.Id).Skip(skip).Take(Math.Clamp(take, 1, 200)).ToListAsync(ct);

            foreach (var book in books)
            {
                ct.ThrowIfCancellationRequested();
                var files = string.IsNullOrWhiteSpace(book.TextPath) ? [] : ReferenceBookImporter.SafeGetVolFiles(book.TextPath);
                var batch = new List<Dictionary<string, object?>>(300);
                int currentBookChunks = 0;

                foreach (var file in files)
                {
                    var volNo = ReferenceBookImporter.VolumeNo(file);
                    var body = ReadVolumeBody(file);
                    if (body.Length == 0) continue;

                    var words = body.Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
                    for (int i = 0, chunkIdx = 0; i < words.Length; i += chunkWords, chunkIdx++)
                    {
                        var chunk = string.Join(' ', words.Skip(i).Take(chunkWords));
                        batch.Add(new Dictionary<string, object?>
                        {
                            ["id"] = $"{book.Id}-{volNo}-{chunkIdx}",
                            ["type"] = "book",
                            ["title"] = book.Title,
                            ["meta"] = string.IsNullOrEmpty(book.Source) ? "" : $"{book.Source}{(volNo > 0 ? $" • جلد {volNo}" : "")}",
                            ["text"] = chunk,
                            ["bookId"] = book.Id,
                            ["refId"] = book.Id
                        });
                        currentBookChunks++;
                        if (batch.Count >= 300)
                        {
                            await PostMeiliBatchAsync(http, "books", batch, ct);
                            batch.Clear();
                        }
                    }
                }

                if (batch.Count > 0)
                {
                    await PostMeiliBatchAsync(http, "books", batch, ct);
                    batch.Clear();
                }

                book.ChunkCount = currentBookChunks;
                book.UpdatedAt = DateTime.UtcNow;
                bookChunks += currentBookChunks;
                booksDone++;
                _log.LogInformation("Indexed book {BookId} ({Title}): {Chunks} chunks", book.Id, book.Title, currentBookChunks);
            }
            await _db.SaveChangesAsync(ct);
            nextSkip = skip + books.Count;
        }

        _log.LogInformation("Meili index done: quran={Quran} hadiths={Hadiths} bookChunks={Chunks} books={Books}",
            coreQuran, coreHadith, bookChunks, booksDone);
        return Ok(new
        {
            scope,
            quranDocs = coreQuran,
            hadithDocs = coreHadith,
            bookChunks,
            booksIndexed = booksDone,
            totalBooks,
            nextSkip = scope is "books" or "all" ? nextSkip : (int?)null
        });
    }

    private async Task<(int Quran, int Hadith)> IndexCoreAsync(HttpClient http, CancellationToken ct)
    {
        // Quran verses
        var quranVerses = await _db.QuranVerses.AsNoTracking().ToListAsync(ct);
        int quran = 0;
        foreach (var batch in quranVerses.Chunk(1000))
        {
            var docs = batch.Select(v => new Dictionary<string, object?>
            {
                ["id"] = v.Id,
                ["refId"] = v.Id,
                ["type"] = "quran",
                ["title"] = $"سوره {v.Surah} — آیه {v.VerseNo}",
                ["meta"] = v.Topic ?? "",
                ["text"] = $"{v.TextAr} {v.TextFa}",
                ["surah"] = v.Surah,
                ["verseNo"] = v.VerseNo
            }).ToList();
            await PostMeiliBatchAsync(http, "quran", docs, ct);
            quran += docs.Count;
        }

        // Hadiths
        var hadiths = await _db.Hadiths.AsNoTracking().ToListAsync(ct);
        int hadith = 0;
        foreach (var batch in hadiths.Chunk(200))
        {
            var docs = batch.Select(h => new Dictionary<string, object?>
            {
                ["id"] = h.Id,
                ["refId"] = h.Id,
                ["type"] = "hadith",
                ["title"] = h.Source,
                ["meta"] = string.Join(" • ", new[] { h.Narrator, h.Topic }.Where(x => !string.IsNullOrWhiteSpace(x))),
                ["text"] = $"{h.TextAr} {h.TextFa}",
                ["narrator"] = h.Narrator,
                ["topic"] = h.Topic
            }).ToList();
            await PostMeiliBatchAsync(http, "hadiths", docs, ct);
            hadith += docs.Count;
        }

        return (quran, hadith);
    }

    private static async Task EnsureIndexAsync(HttpClient http, string index, CancellationToken ct)
    {
        // If the index was auto-created earlier without a primary key, set it now.
        var patchBody = JsonSerializer.Serialize(new Dictionary<string, object?> { ["primaryKey"] = "id" });
        var get = await http.GetAsync($"/indexes/{index}", ct);
        if (get.IsSuccessStatusCode)
        {
            using var patch = new StringContent(patchBody, Encoding.UTF8, "application/json");
            await http.PatchAsync($"/indexes/{index}", patch, ct);
            return;
        }

        var body = JsonSerializer.Serialize(new Dictionary<string, object?> { ["uid"] = index, ["primaryKey"] = "id" });
        using var content = new StringContent(body, Encoding.UTF8, "application/json");
        await http.PostAsync("/indexes", content, ct);
    }

    private async Task PostMeiliBatchAsync(HttpClient http, string index, List<Dictionary<string, object?>> docs, CancellationToken ct)
    {
        var json = JsonSerializer.Serialize(docs, new JsonSerializerOptions { WriteIndented = false });
        using var content = new StringContent(json, Encoding.UTF8, "application/json");
        var resp = await http.PostAsync($"/indexes/{index}/documents", content, ct);
        if (!resp.IsSuccessStatusCode)
        {
            var body = await resp.Content.ReadAsStringAsync(ct);
            _log.LogWarning("Meili {Index} batch failed: {Status} {Body}", index, resp.StatusCode, body);
        }
    }

    private static string ReadVolumeBody(string file)
    {
        try
        {
            var text = System.IO.File.ReadAllText(file, Encoding.UTF8);
            var body = Regex.Replace(text, @"^#.*$", "", RegexOptions.Multiline);
            body = Regex.Replace(body, @"\[images:[^\]]+\]", "", RegexOptions.None);
            return body.Trim();
        }
        catch
        {
            return string.Empty;
        }
    }
}
