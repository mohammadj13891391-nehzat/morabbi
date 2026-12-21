using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

public class SearchService : ISearchService
{
    private readonly AppDbContext _db;
    private readonly IFallbackSearchService? _fastSearch;

    public SearchService(AppDbContext db, IFallbackSearchService? fastSearch = null)
    {
        _db = db;
        _fastSearch = fastSearch;
    }

    public async Task<GlobalSearchResult> SearchAsync(string q, int userId, string role, int[]? branchIds, int perType = 10)
    {
        var query = q.Trim();
        if (query.Length == 0)
        {
            return new GlobalSearchResult([], [], [], [], [], []);
        }

        // Try Meilisearch first — returns null when Meili is down (zero regression).
        // Fast hits only cover Quran/Hadith/books; local SQL queries below still run
        // for reports/plans/people/tasks so global search stays complete.
        GlobalSearchResult? fast = null;
        if (_fastSearch is not null)
        {
            fast = await _fastSearch.FastSearchAsync(query, perType);
        }

        var isStaff = RoleNames.Staff.Contains(role);
        // Empty-safe برای مدیران شعبه: بی‌شعبه = نتیجهٔ خالی (نه سراسری).
        var adminIds = branchIds ?? Array.Empty<int>();
        var adminHasBranch = adminIds.Length > 0;

        // ===== reports =====
        var reportsQuery = _db.DailyReports
            .Include(r => r.Instructor).Include(r => r.Branch)
            .Where(r => r.Subject.Contains(query) || (r.Summary != null && r.Summary.Contains(query)) || r.Content.Contains(query));
        if (!isStaff) reportsQuery = reportsQuery.Where(r => r.InstructorId == userId);
        else if (RoleNames.BranchAdmins.Contains(role))
            reportsQuery = reportsQuery.Where(r => adminHasBranch && adminIds.Contains(r.BranchId));
        var reportRows = await reportsQuery.OrderByDescending(r => r.CreatedAt).Take(perType).ToListAsync();
        var reports = reportRows.Select(r => new SearchHit("report", r.Id, r.Subject,
            $"{r.Instructor?.Name ?? ""} • {r.Branch?.Name ?? ""}", r.Date.ToString("yyyy-MM-dd"), r.Status)).ToList();

        // ===== lesson plans =====
        var plansQuery = _db.LessonPlans
            .Include(p => p.Instructor).Include(p => p.Branch)
            .Where(p => p.Title.Contains(query) || p.Subject.Contains(query) || (p.GeneralObjective != null && p.GeneralObjective.Contains(query)));
        if (!isStaff) plansQuery = plansQuery.Where(p => p.InstructorId == userId);
        else if (RoleNames.BranchAdmins.Contains(role))
            plansQuery = plansQuery.Where(p => adminHasBranch && adminIds.Contains(p.BranchId));
        var planRows = await plansQuery.OrderByDescending(p => p.CreatedAt).Take(perType).ToListAsync();
        var plans = planRows.Select(p => new SearchHit("lesson_plan", p.Id, p.Title,
            $"{p.Instructor?.Name ?? ""} • {p.Branch?.Name ?? ""}", p.CreatedAt.ToString("yyyy-MM-dd"), p.Status)).ToList();

        // ===== people =====
        var peopleRows = await _db.People
            .Where(p => p.Name.Contains(query) || (p.Note != null && p.Note.Contains(query)) || (p.Grade != null && p.Grade.Contains(query)))
            .OrderBy(p => p.Name).Take(perType).ToListAsync();
        var people = peopleRows.Select(p =>
        {
            var meta = string.Join(" • ", new[] { p.Grade, p.Group }.Where(x => !string.IsNullOrWhiteSpace(x)));
            return new SearchHit("person", p.Id, p.Name,
                string.IsNullOrEmpty(meta) ? null : meta,
                p.JoinDate, null);
        }).ToList();

        // ===== quran verses =====
        // When Meili answered (fast != null), trust its deep-text results and skip
        // the expensive SQL LIKE scan. Only fall back to LIKE when Meili is down.
        List<SearchHit> quran;
        if (fast is not null)
        {
            quran = fast.QuranVerses;
        }
        else
        {
            var quranRows = await _db.QuranVerses
                .Where(v => v.TextAr.Contains(query) || (v.TextFa != null && v.TextFa.Contains(query)) || (v.Topic != null && v.Topic.Contains(query)))
                .OrderBy(v => v.Surah).Take(perType).ToListAsync();
            quran = quranRows.Select(v => new SearchHit("quran", v.Id,
                $"سوره {v.Surah} — آیه {v.VerseNo}",
                Truncate(v.TextFa ?? v.TextAr, 120), null, null)).ToList();
        }

        // ===== hadiths =====
        List<SearchHit> hadiths;
        if (fast is not null)
        {
            hadiths = fast.Hadiths;
        }
        else
        {
            var hadithQuery = _db.Hadiths.AsNoTracking()
                .Where(h => (h.Source != null && h.Source.Contains(query))
                    || (h.Narrator != null && h.Narrator.Contains(query))
                    || (h.Topic != null && h.Topic.Contains(query)));
            var hadithRows = await hadithQuery.OrderBy(h => h.Source).Take(perType).ToListAsync();
            hadiths = hadithRows.Select(h => new SearchHit("hadith", h.Id, h.Source,
                $"{h.Narrator}{(h.Topic is null ? "" : " • " + h.Topic)}", null, null)).ToList();
        }

        // ===== tasks =====
        var tasks = new List<SearchHit>();
        if (!isStaff)
        {
            var myTasks = await _db.Tasks
                .Where(t => t.InstructorId == userId && t.Text.Contains(query))
                .Take(perType).ToListAsync();
            tasks = myTasks.Select(t => new SearchHit("task", t.Id, t.Text,
                t.Done ? "انجام‌شده" : "در پیش", t.Due, null)).ToList();
        }

        return new GlobalSearchResult(reports, plans, people, quran, hadiths, tasks);
    }

    private static string? Truncate(string? text, int max)
    {
        if (string.IsNullOrWhiteSpace(text)) return null;
        return text.Length <= max ? text : text[..max] + "…";
    }
}
