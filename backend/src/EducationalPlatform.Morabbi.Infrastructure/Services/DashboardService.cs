using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

public class DashboardService : IDashboardService
{
    private readonly AppDbContext _db;

    public DashboardService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<object> GetSummaryAsync(int userId, string role, int? branchId)
    {
        var isStaff = role is "admin" or "manager" or "branch_manager" or "evaluator"
            or "brothers_skills_supervisor" or "sisters_skills_supervisor";

        var reportQuery = _db.DailyReports.AsQueryable();
        var planQuery = _db.LessonPlans.AsQueryable();
        if (!isStaff)
        {
            reportQuery = reportQuery.Where(r => r.InstructorId == userId);
            planQuery = planQuery.Where(p => p.InstructorId == userId);
        }
        else if (role == "branch_manager" && branchId.HasValue)
        {
            reportQuery = reportQuery.Where(r => r.BranchId == branchId);
            planQuery = planQuery.Where(p => p.BranchId == branchId);
        }

        var reports = await reportQuery
            .GroupBy(r => r.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Status, x => x.Count);

        var plans = await planQuery
            .GroupBy(p => p.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Status, x => x.Count);

        var user = await _db.Users.FindAsync(userId);
        var pendingApprovals = 0;
        if (role is "admin" or "manager" or "branch_manager")
        {
            pendingApprovals = await _db.Users.CountAsync(u => u.ApprovalStatus == "pending");
        }

        var recentNotifications = await _db.Notifications
            .Where(n => n.UserId == userId)
            .OrderByDescending(n => n.CreatedAt)
            .Take(10)
            .ToListAsync();

        return new
        {
            user = new { user?.Id, user?.Name, user?.Role, user?.BranchId, user?.TotalPoints, user?.RecognitionsCount },
            reports = CountByStatus(reports),
            lessonPlans = CountByStatus(plans),
            pendingApprovals,
            recentNotifications
        };
    }

    private static object CountByStatus(Dictionary<string, int> map)
    {
        return new
        {
            total = map.Values.Sum(),
            draft = map.GetValueOrDefault("DRAFT", 0),
            submitted = map.GetValueOrDefault("SUBMITTED", 0),
            approved = map.GetValueOrDefault("APPROVED", 0),
            returned = map.GetValueOrDefault("RETURNED", 0)
        };
    }

    public async Task<object> GetBranchTeamAsync(int branchId)
    {
        var coaches = await _db.Users
            .Where(u => u.BranchId == branchId && u.Active)
            .OrderBy(u => u.Name)
            .Select(u => new { u.Id, u.Name, u.Role, u.TotalPoints })
            .ToListAsync();

        var coachIds = coaches.Select(c => c.Id).ToList();
        var now = DateTime.UtcNow;
        var since30 = now.AddDays(-30);
        var since7 = now.AddDays(-7);

        var reportStats = await _db.DailyReports
            .Where(r => coachIds.Contains(r.InstructorId) && r.Date >= since30)
            .GroupBy(r => r.InstructorId)
            .Select(g => new
            {
                InstructorId = g.Key,
                Count = g.Count(),
                LastDate = g.Max(r => r.Date)
            })
            .ToDictionaryAsync(x => x.InstructorId, x => new { x.Count, x.LastDate });

        var trackerStats = await _db.DailyTrackers
            .Where(t => coachIds.Contains(t.InstructorId) && t.CreatedAt >= since7)
            .GroupBy(t => t.InstructorId)
            .Select(g => new { InstructorId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.InstructorId, x => x.Count);

        var rows = coaches.Select(c =>
        {
            reportStats.TryGetValue(c.Id, out var rep);
            trackerStats.TryGetValue(c.Id, out var trackedDays);
            var reports30d = rep?.Count ?? 0;
            var lastReport = rep?.LastDate;
            var inactive = lastReport is null || lastReport < since7;
            return new
            {
                coachId = c.Id,
                name = c.Name,
                role = c.Role,
                totalPoints = c.TotalPoints,
                reports30d,
                lastReportAt = lastReport,
                trackedDays7d = trackedDays,
                inactive
            };
        }).ToList();

        return new
        {
            branchId,
            totalCoaches = rows.Count,
            activeCoaches = rows.Count(r => !r.inactive),
            inactiveCoaches = rows.Count(r => r.inactive),
            totalReports30d = rows.Sum(r => r.reports30d),
            coaches = rows
        };
    }

    public async Task<object> GetWeeklyKpisAsync(int? branchId)
    {
        var now = DateTime.UtcNow;
        var weekStart = now.AddDays(-7);
        var prevStart = now.AddDays(-14);

        var userQuery = _db.Users.Where(u => u.Active);
        var reportQuery = _db.DailyReports.AsQueryable();
        var planQuery = _db.LessonPlans.AsQueryable();
        var trackerQuery = _db.DailyTrackers.AsQueryable();
        var sessionQuery = _db.Sessions.AsQueryable();

        if (branchId.HasValue)
        {
            userQuery = userQuery.Where(u => u.BranchId == branchId);
            reportQuery = reportQuery.Where(r => r.BranchId == branchId);
            planQuery = planQuery.Where(p => p.BranchId == branchId);
            var ids = await userQuery.Select(u => u.Id).ToListAsync();
            trackerQuery = trackerQuery.Where(t => ids.Contains(t.InstructorId));
            sessionQuery = sessionQuery.Where(s => ids.Contains(s.InstructorId));
        }

        var coachCount = await userQuery.CountAsync(u =>
            u.Role == "coach" || u.Role == "instructor_assistant");

        var reportsWeek = await reportQuery.CountAsync(r => r.Date >= weekStart);
        var reportsPrev = await reportQuery.CountAsync(r => r.Date >= prevStart && r.Date < weekStart);
        var reportsApproved = await reportQuery.CountAsync(r => r.Date >= weekStart && r.Status == "APPROVED");
        var reportsReturned = await reportQuery.CountAsync(r => r.Date >= weekStart && r.Status == "RETURNED");

        var plansWeek = await planQuery.CountAsync(p => p.CreatedAt >= weekStart);
        var sessionsWeek = await sessionQuery.CountAsync(s =>
            s.CreatedAt >= weekStart || (s.Date != null && string.Compare(s.Date, now.ToString("yyyy-MM-dd")) >= 0
                && string.Compare(s.Date, now.AddDays(7).ToString("yyyy-MM-dd")) <= 0));

        var trackerEntries = await trackerQuery.CountAsync(t => t.CreatedAt >= weekStart);
        var trackerCoverage = coachCount > 0
            ? Math.Round(100.0 * trackerEntries / (coachCount * 7), 1)
            : 0;

        var reportDelta = reportsPrev > 0
            ? Math.Round(100.0 * (reportsWeek - reportsPrev) / reportsPrev, 1)
            : (reportsWeek > 0 ? 100.0 : 0);

        return new
        {
            period = new { from = weekStart.ToString("yyyy-MM-dd"), to = now.ToString("yyyy-MM-dd") },
            coachCount,
            trackerCoveragePercent = trackerCoverage,
            reportsWeek,
            reportsPrevWeek = reportsPrev,
            reportDeltaPercent = reportDelta,
            reportsApproved,
            reportsReturned,
            plansWeek,
            sessionsWeek
        };
    }
}
