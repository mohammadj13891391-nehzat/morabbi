using System.Text.Json;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.Extensions.Configuration;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

/// <summary>
/// Meilisearch-backed fast search. Returns null when Meili is unavailable
/// so callers fall back to SQL LIKE (existing behavior, zero regression).
/// ponytail: raw HttpClient + System.Text.Json — no NuGet dependency needed.
/// </summary>
public class MeiliSearchService : IFallbackSearchService
{
    private readonly IHttpClientFactory _httpFactory;
    private readonly IConfiguration _config;

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true
    };

    public MeiliSearchService(IHttpClientFactory httpFactory, IConfiguration config)
    {
        _httpFactory = httpFactory;
        _config = config;
    }

    /// <summary>Fast deep-text search. Returns null if Meilisearch is down or has no index.</summary>
    public async Task<GlobalSearchResult?> FastSearchAsync(string q, int perType = 10)
    {
        try
        {
            var baseUri = _config["Meili:BaseUrl"] ?? "http://localhost:7700";
            var http = _httpFactory.CreateClient();
            http.BaseAddress = new Uri(baseUri);
            http.Timeout = TimeSpan.FromSeconds(2);

            // Fan out all three index queries in parallel (no separate health call).
            var results = await Task.WhenAll(
                QueryIndexAsync(http, "quran", q, perType),
                QueryIndexAsync(http, "hadiths", q, perType),
                QueryIndexAsync(http, "books", q, perType));

            var quranHits = results[0];
            var hadithHits = results[1];
            var bookHits = results[2];

            // All three failed → Meili is down/unreachable: caller falls back to LIKE.
            if (quranHits is null && hadithHits is null && bookHits is null)
                return null;

            var quran = (quranHits ?? []).Select(h => new SearchHit(
                "quran", h.RefId ?? 0, h.Title ?? $"سوره {h.Surah} — آیه {h.VerseNo}",
                h.Meta, h.Date, h.Status)).ToList();

            var hadiths = (hadithHits ?? [])
                .GroupBy(h => h.RefId ?? 0).Select(g => g.First())
                .Select(h => new SearchHit("hadith", h.RefId ?? 0, h.Title ?? "", h.Meta, h.Date, h.Status))
                .ToList();

            var books = (bookHits ?? [])
                .GroupBy(h => h.RefId ?? h.BookId ?? 0).Select(g => g.First())
                .Select(h => new SearchHit("book", h.RefId ?? h.BookId ?? 0, h.Title ?? "کتاب", h.Meta, h.Date, h.Status))
                .ToList();

            return new GlobalSearchResult(
                new List<SearchHit>(), new List<SearchHit>(), new List<SearchHit>(),
                quran, hadiths.Concat(books).ToList(), new List<SearchHit>());
        }
        catch
        {
            return null; // any network/parse error → fallback to LIKE
        }
    }

    /// <summary>Returns null on transport/HTTP error (Meili unavailable). Empty list = no hits.</summary>
    private static async Task<List<MeiliHit>?> QueryIndexAsync(HttpClient http, string index, string q, int limit)
    {
        try
        {
            var url = $"/indexes/{index}/search?q={Uri.EscapeDataString(q)}&limit={limit}&attributesToRetrieve=refId,bookId,title,meta,surah,verseNo,date,status";
            var resp = await http.GetAsync(url);
            if (!resp.IsSuccessStatusCode) return null;

            var raw = await resp.Content.ReadAsStringAsync();
            var doc = JsonSerializer.Deserialize<MeiliSearchResponse>(raw, JsonOpts);
            return doc?.Hits ?? [];
        }
        catch
        {
            return null;
        }
    }
}

internal record MeiliSearchResponse(int? EstimatedTotalHits, List<MeiliHit>? Hits);

internal class MeiliHit
{
    public int? RefId { get; set; }
    public int? BookId { get; set; }
    public string? Type { get; set; }
    public string? Title { get; set; }
    public string? Meta { get; set; }
    public string? Date { get; set; }
    public string? Status { get; set; }
    public string? Surah { get; set; }
    public int? VerseNo { get; set; }
    public string? Text { get; set; }
}
