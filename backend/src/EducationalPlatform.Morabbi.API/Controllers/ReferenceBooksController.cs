using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.API.Controllers;

/// <summary>
/// Read-only access to reference-book meta (SQL) and their full text (Meilisearch
/// "books" index). Open to any authenticated user, matching the other tarbiyati
/// reads; writes stay in AdminReferenceController.
/// </summary>
[ApiController]
[Route("api/reference-books")]
[Authorize]
public class ReferenceBooksController : ControllerBase
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true
    };

    private readonly AppDbContext _db;
    private readonly IHttpClientFactory _httpFactory;
    private readonly IConfiguration _config;

    public ReferenceBooksController(AppDbContext db, IHttpClientFactory httpFactory, IConfiguration config)
    {
        _db = db;
        _httpFactory = httpFactory;
        _config = config;
    }

    private MeiliBookClient Meili()
    {
        var baseUri = _config["Meili:BaseUrl"] ?? "http://127.0.0.1:7700";
        return new MeiliBookClient(_httpFactory.CreateClient(), baseUri);
    }

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] string? search, [FromQuery] int take = 100)
    {
        var q = _db.RefBooks.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            q = q.Where(b =>
                b.Title.Contains(s) ||
                (b.Author != null && b.Author.Contains(s)) ||
                (b.Source != null && b.Source.Contains(s)) ||
                (b.Category != null && b.Category.Contains(s)));
        }
        var items = await q.OrderBy(b => b.Title).Take(Math.Clamp(take, 1, 500)).ToListAsync();
        return Ok(items);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var book = await _db.RefBooks.AsNoTracking().FirstOrDefaultAsync(b => b.Id == id);
        return book is null ? NotFound(new { error = "کتاب یافت نشد" }) : Ok(book);
    }

    /// <summary>Full-text search inside one book (Meilisearch). 503 when Meili is down.</summary>
    [HttpGet("{id:int}/search")]
    public async Task<IActionResult> SearchBook(int id, [FromQuery] string? q, [FromQuery] int take = 10, [FromQuery] int page = 0)
    {
        var book = await _db.RefBooks.AsNoTracking().FirstOrDefaultAsync(b => b.Id == id);
        if (book is null) return NotFound(new { error = "کتاب یافت نشد" });

        take = Math.Clamp(take, 1, 50);
        page = Math.Max(0, page);
        var query = Regex.Replace(q?.Trim() ?? string.Empty, @"\s+", " ");

        try
        {
            var r = await Meili().SearchAsync("books", query, book.Id, take, page * take);
            var chunks = (r.Hits ?? [])
                .Select(h => new
                {
                    id = h.Id,
                    text = h.Text,
                    textHl = h.Formatted?.Text,
                    title = h.Title,
                    meta = h.Meta
                })
                .ToList();
            return Ok(new { book, total = r.EstimatedTotalHits ?? 0, page, take, chunks });
        }
        catch (Exception ex)
        {
            return StatusCode(503, new { error = "جستجوی متنی کتاب‌ها در دسترس نیست (Meilisearch خاموش است)", detail = ex.Message });
        }
    }

    /// <summary>Sample chunks of a book (sequential-ish listing via doc search). 503 when Meili is down.</summary>
    [HttpGet("{id:int}/chunks")]
    public async Task<IActionResult> Chunks(int id, [FromQuery] int take = 20, [FromQuery] int page = 0)
    {
        if (!await _db.RefBooks.AnyAsync(b => b.Id == id)) return NotFound(new { error = "کتاب یافت نشد" });
        take = Math.Clamp(take, 1, 100);
        page = Math.Max(0, page);
        try
        {
            var r = await Meili().DocsAsync("books", id, take, page * take);
            return Ok(new { total = r.Total, chunks = r.Chunks });
        }
        catch (Exception ex)
        {
            return StatusCode(503, new { error = "متن کتاب‌ها در دسترس نیست (Meilisearch خاموش است)", detail = ex.Message });
        }
    }

    /// <summary>Minimal Meilisearch HTTP client for read queries (no master key in dev).</summary>
    private sealed class MeiliBookClient
    {
        private readonly HttpClient _http;

        public MeiliBookClient(HttpClient http, string baseUri)
        {
            _http = http;
            _http.BaseAddress = new Uri(baseUri);
            _http.Timeout = TimeSpan.FromSeconds(15);
        }

        public async Task<BookSearchResult> SearchAsync(string index, string q, int bookId, int limit, int offset)
        {
            var body = JsonSerializer.Serialize(new
            {
                q,
                filter = $"bookId = {bookId}",
                limit,
                offset,
                attributesToRetrieve = new[] { "id", "text", "title", "meta" },
                attributesToHighlight = new[] { "text" },
                attributesToCrop = new[] { "text" },
                cropLength = 300,
                cropMarker = " … "
            });
            using var content = new StringContent(body, Encoding.UTF8, "application/json");
            var resp = await _http.PostAsync($"/indexes/{index}/search", content);
            if (!resp.IsSuccessStatusCode) throw new InvalidOperationException($"Meili HTTP {(int)resp.StatusCode}");
            var raw = await resp.Content.ReadAsStringAsync();
            return JsonSerializer.Deserialize<BookSearchResult>(raw, JsonOpts)
                   ?? throw new InvalidOperationException("empty Meili response");
        }

        public async Task<BookDocsResult> DocsAsync(string index, int bookId, int limit, int offset)
        {
            // Meili چندپارامتری `fields=a&fields=b` را پشتیبانی نمی‌کند (فقط آخری اعمال می‌شود) → باید کاما-جدا باشد
            var url = $"/indexes/{index}/documents?filter={Uri.EscapeDataString($"bookId = {bookId}")}&limit={limit}&offset={offset}&fields=id,text,meta";
            var resp = await _http.GetAsync(url);
            if (!resp.IsSuccessStatusCode) throw new InvalidOperationException($"Meili HTTP {(int)resp.StatusCode}");
            var raw = await resp.Content.ReadAsStringAsync();
            var doc = JsonSerializer.Deserialize<BookDocsEnvelope>(raw, JsonOpts);
            var chunks = (doc?.Results ?? []).Select(r => new BookChunk(
                GetStr(r, "id") ?? "",
                GetStr(r, "text") ?? "",
                GetStr(r, "meta"))).ToList();
            return new BookDocsResult(doc?.Total ?? 0, chunks);
        }

        private static string? GetStr(JsonElement e, string prop)
        {
            if (e.ValueKind != System.Text.Json.JsonValueKind.Object
                || !e.TryGetProperty(prop, out var v))
            {
                return null;
            }
            return v.ValueKind switch
            {
                System.Text.Json.JsonValueKind.String => v.GetString(),
                System.Text.Json.JsonValueKind.Number => v.GetRawText(),
                System.Text.Json.JsonValueKind.Null => null,
                _ => null
            };
        }
    }

    public record BookSearchResult(int? EstimatedTotalHits, List<BookSearchHit>? Hits);
    public record BookSearchHit(
        string? Id,
        string? Text,
        string? Title,
        string? Meta,
        [property: JsonPropertyName("_formatted")] BookFormatted? Formatted);
    public record BookFormatted([property: JsonPropertyName("text")] string? Text);
    public record BookChunk(string Id, string Text, string? Meta);
    public record BookDocsResult(int Total, List<BookChunk> Chunks);
    private record BookDocsEnvelope(int? Total, List<JsonElement>? Results);
}
