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
}
