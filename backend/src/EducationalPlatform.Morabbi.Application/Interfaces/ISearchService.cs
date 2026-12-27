using EducationalPlatform.Morabbi.Application.DTOs;

namespace EducationalPlatform.Morabbi.Application.Interfaces;

public record SearchHit(string Type, int Id, string Title, string? Subtitle, string? Date, string? Status);

public record GlobalSearchResult(List<SearchHit> Reports, List<SearchHit> LessonPlans, List<SearchHit> People, List<SearchHit> QuranVerses, List<SearchHit> Hadiths, List<SearchHit> Tasks);

public interface ISearchService
{
    /// <param name="branchIds">null=سراسری؛ خالی=هیچ (مدیران شعبهٔ بی‌شعبه)؛ وگرنه فهرست شعبه‌ها.</param>
    Task<GlobalSearchResult> SearchAsync(string q, int userId, string role, int[]? branchIds, int perType = 10);
}

/// <summary>
/// Meilisearch-backed fast search. Returns null when Meili is unavailable
/// so callers can fall back to SQL LIKE (existing behavior, zero regression).
/// ponytail: raw HttpClient + System.Text.Json to avoid a NuGet dependency;
/// upgrade path: Meilisearch.Official.Client NuGet when we add facet/filter needs.
/// </summary>
public interface IFallbackSearchService
{
    /// <summary>Fast deep-text search. Returns null if Meilisearch is down or has no index.</summary>
    Task<GlobalSearchResult?> FastSearchAsync(string q, int perType = 10);
}
