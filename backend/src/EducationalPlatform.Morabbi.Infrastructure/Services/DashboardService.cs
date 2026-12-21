using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Filters;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

public class DashboardService : IDashboardService
{
    private readonly AppDbContext _db;
    private readonly INotificationService _notifications;

    public DashboardService(AppDbContext db, INotificationService notifications)
    {
        _db = db;
        _notifications = notifications;
    }

    public async Task<object> GetSummaryAsync(int userId, string role, int[]? branchIds)
    {
        var isStaff = role is "admin" or "manager" or "branch_manager" or "branch_exec_manager" or "evaluator"
            or "brothers_skills_supervisor" or "sisters_skills_supervisor"
            or "quran_officer" or "quran_officer_brothers" or "quran_officer_sisters";

        var reportQuery = _db.DailyReports.AsQueryable();
        var planQuery = _db.LessonPlans.AsQueryable();
        if (!isStaff)
        {
            reportQuery = reportQuery.Where(r => r.InstructorId == userId);
            planQuery = planQuery.Where(p => p.InstructorId == userId);
        }
        else if (RoleNames.BranchAdmins.Contains(role))
        {
            // Empty-safe: مدیران شعبهٔ بی‌شعبه نباید دادهٔ سراسری ببیند (بازخورد #16).
            if (branchIds is { Length: > 0 })
            {
                reportQuery = reportQuery.Where(r => branchIds.Contains(r.BranchId));
                planQuery = planQuery.Where(p => branchIds.Contains(p.BranchId));
            }
            else
            {
                reportQuery = reportQuery.Where(r => false);
                planQuery = planQuery.Where(p => false);
            }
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
        if (role is "admin" or "manager")
        {
            pendingApprovals = await _db.Users.CountAsync(u => u.ApprovalStatus == "pending");
        }
        else if (RoleNames.BranchAdmins.Contains(role) && branchIds is { Length: > 0 })
        {
            // دامنهٔ مدیران شعبه فقط شعبه‌های خودشان است (یک یا چند) — اصلی یا اضافی.
            pendingApprovals = await _db.Users
                .Where(u => u.ApprovalStatus == "pending")
                .Where(UserFilters.InBranches(branchIds))
                .CountAsync();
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

    public async Task<object> GetBranchTeamAsync(int[]? branchIds, int viewerId = 0, bool canSeeFullNames = false)
    {
        var coachQuery = _db.Users.Where(u => u.Active);
        if (branchIds is { Length: > 0 })
        {
            // چندشعبگی: کاربر در شعبۀ اصلی یا یکی از شعبه‌های اضافی‌اش عضو شمرده می‌شود.
            coachQuery = coachQuery.Where(UserFilters.InBranches(branchIds));
        }
        var coaches = await coachQuery
            .OrderBy(u => u.Name)
            .Select(u => new { u.Id, u.Name, u.Gender, u.Role, u.TotalPoints })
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
                // حریم خصوصی: غیر از مدیران (و خودِ شخص) نام کامل دیده نمی‌شود.
                name = NamePresenter.Present(c.Name, c.Gender, canSeeFullNames || viewerId == c.Id),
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
            branchId = branchIds is { Length: > 0 } ? (int?)branchIds[0] : null,
            branchIds,
            totalCoaches = rows.Count,
            activeCoaches = rows.Count(r => !r.inactive),
            inactiveCoaches = rows.Count(r => r.inactive),
            totalReports30d = rows.Sum(r => r.reports30d),
            coaches = rows
        };
    }

    public async Task<object> GetWeeklyKpisAsync(int[]? branchIds)
    {
        var now = DateTime.UtcNow;
        var weekStart = now.AddDays(-7);
        var prevStart = now.AddDays(-14);

        var userQuery = _db.Users.Where(u => u.Active);
        var reportQuery = _db.DailyReports.AsQueryable();
        var planQuery = _db.LessonPlans.AsQueryable();
        var trackerQuery = _db.DailyTrackers.AsQueryable();
        var sessionQuery = _db.Sessions.AsQueryable();

        if (branchIds is { Length: > 0 })
        {
            userQuery = userQuery.Where(UserFilters.InBranches(branchIds));
            reportQuery = reportQuery.Where(r => branchIds.Contains(r.BranchId));
            planQuery = planQuery.Where(p => branchIds.Contains(p.BranchId));
            var ids = await userQuery.Select(u => u.Id).ToListAsync();
            trackerQuery = trackerQuery.Where(t => ids.Contains(t.InstructorId));
            sessionQuery = sessionQuery.Where(s => ids.Contains(s.InstructorId));
        }

        var coachCount = await userQuery.CountAsync(u =>
            RoleNames.CoachLike.Contains(u.Role) || RoleNames.CoachLike.Contains(u.SecondRole!)
            && u.SecondRoleStatus == "approved"
            || u.Roles.Any(r => RoleNames.CoachLike.Contains(r.Role) && r.Status == "approved"));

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

    public async Task<object> GetEvaluationMetricsAsync(int evaluatorId, int[]? branchIds)
    {
        var now = DateTime.UtcNow;
        var monthStart = now.AddMonths(-1);

        var evalQuery = _db.Evaluations.Where(e => e.EvaluatorId == evaluatorId);
        var sessionQuery = _db.Sessions.AsQueryable();
        var attendanceQuery = _db.Attendances.AsQueryable();

        if (branchIds is { Length: > 0 })
        {
            var userIds = await _db.Users.Where(UserFilters.InBranches(branchIds)).Where(u => u.Active)
                .Select(u => u.Id).ToListAsync();
            evalQuery = evalQuery.Where(e => userIds.Contains(e.TargetId) || userIds.Contains(e.EvaluatorId));
            sessionQuery = sessionQuery.Where(s => userIds.Contains(s.InstructorId));
        }

        // Evaluation counts
        var totalEvals = await evalQuery.CountAsync();
        var approvedEvals = await evalQuery.CountAsync(e => e.Status == "APPROVED" || e.Status == "FINALIZED");
        var evalMonth = await evalQuery.CountAsync(e => e.CreatedAt >= monthStart);

        // Average score (parse JSON Scores)
        var recentEvals = await evalQuery
            .Where(e => e.CreatedAt >= monthStart && e.Scores != null && e.Scores != "{}")
            .Select(e => e.Scores)
            .Take(50)
            .ToListAsync();
        double? avgScore = null;
        if (recentEvals.Count > 0)
        {
            var parsed = recentEvals
                .Select(s =>
                {
                    try 
                    { 
                        var dict = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, double>>(s);
                        return dict != null ? (double?)dict.Values.Average() : null; 
                    }
                    catch { return null; }
                })
                .Where(v => v.HasValue).Select(v => v!.Value).ToList();
            if (parsed.Count > 0) avgScore = Math.Round(parsed.Average(), 2);
        }

        // Session coverage: sessions held vs sessions evaluated
        var totalSessions = await sessionQuery.CountAsync();
        var sessionsMonth = await sessionQuery.CountAsync(s =>
            s.CreatedAt >= monthStart || (s.Date != null && s.Date.Length > 0 && 
                string.Compare(s.Date, monthStart.ToString("yyyy-MM-dd")) >= 0));
        var evaluatedSessionIds = await evalQuery
            .Where(e => e.TargetType == "session" && e.CreatedAt >= monthStart)
            .Select(e => e.TargetId)
            .Distinct()
            .ToListAsync();
        var sessionCoverage = totalSessions > 0
            ? Math.Round(100.0 * evaluatedSessionIds.Count / totalSessions, 1)
            : 0;

        // Student training progress: attendance rate (PRESENT / total records in last month)
        var recentAttendance = await attendanceQuery
            .Where(a => a.CreatedAt >= monthStart)
            .Select(a => a.Status)
            .ToListAsync();
        var presentCount = recentAttendance.Count(s => s == "PRESENT");
        var attendanceRate = recentAttendance.Count > 0
            ? Math.Round(100.0 * presentCount / recentAttendance.Count, 1)
            : 0;

        var totalStudents = await _db.People.CountAsync();

        return new
        {
            evaluatorId,
            period = new { from = monthStart.ToString("yyyy-MM-dd"), to = now.ToString("yyyy-MM-dd") },
            totalEvaluations = totalEvals,
            approvedEvaluations = approvedEvals,
            evaluationsThisMonth = evalMonth,
            averageScore = avgScore,
            totalSessions,
            sessionsThisMonth = sessionsMonth,
            sessionCoveragePercent = sessionCoverage,
            studentsThisMonth = totalStudents,
            attendanceRecords = recentAttendance.Count,
            attendanceRatePercent = attendanceRate
        };
    }

    public async Task<object> GetBranchComparisonAsync()
    {
        var now = DateTime.UtcNow;
        var since30 = now.AddDays(-30);
        var since7 = now.AddDays(-7);

        var branches = await _db.Branches
            .OrderBy(b => b.Name)
            .Select(b => new { b.Id, b.Name })
            .ToListAsync();

        var rows = new List<object>();
        foreach (var b in branches)
        {
            var userIds = await _db.Users
                .Where(UserFilters.InBranch(b.Id)).Where(u => u.Active)
                .Select(u => u.Id)
                .ToListAsync();

            var coachCount = await _db.Users
                .Where(UserFilters.InBranch(b.Id))
                .CountAsync(u => u.Active &&
                    (RoleNames.CoachLike.Contains(u.Role) || RoleNames.CoachLike.Contains(u.SecondRole!) && u.SecondRoleStatus == "approved" || u.Roles.Any(r => RoleNames.CoachLike.Contains(r.Role) && r.Status == "approved")));

            var reports30d = await _db.DailyReports
                .CountAsync(r => r.BranchId == b.Id && r.Date >= since30);

            var tracker7d = await _db.DailyTrackers
                .CountAsync(t => userIds.Contains(t.InstructorId) && t.CreatedAt >= since7);

            var sessionsCount = await _db.Sessions
                .CountAsync(s => userIds.Contains(s.InstructorId));

            var activeCoachIds = await _db.DailyReports
                .Where(r => r.BranchId == b.Id && r.Date >= since30)
                .Select(r => r.InstructorId)
                .Distinct()
                .ToListAsync();

            var trackerCoverage = coachCount > 0
                ? Math.Round(100.0 * tracker7d / (coachCount * 7), 1)
                : 0;

            rows.Add(new
            {
                branchId = b.Id,
                branchName = b.Name,
                coachCount,
                activeCoaches = activeCoachIds.Count,
                reports30d,
                tracker7d,
                trackerCoveragePercent = trackerCoverage,
                sessionsCount
            });
        }

        return new
        {
            generatedAt = now,
            branches = rows
        };
    }

    public async Task<object> SendSmartRemindersAsync(int[]? branchIds, int viewerId = 0, bool canSeeFullNames = false)
    {
        var now = DateTime.UtcNow;
        var sinceReport = now.AddDays(-7);
        var sinceTracker = now.AddDays(-3);
        var sinceReminder = now.AddDays(-3);

        var coachQuery = _db.Users
            .Where(u => u.Active && (RoleNames.CoachLike.Contains(u.Role) || RoleNames.CoachLike.Contains(u.SecondRole!) && u.SecondRoleStatus == "approved" || u.Roles.Any(r => RoleNames.CoachLike.Contains(r.Role) && r.Status == "approved")));
        if (branchIds is { Length: > 0 })
        {
            coachQuery = coachQuery.Where(UserFilters.InBranches(branchIds));
        }

        var coaches = await coachQuery
            .OrderBy(u => u.Name)
            .Select(u => new { u.Id, u.Name, u.Gender })
            .ToListAsync();

        var result = new List<object>();
        var sent = 0;
        var skipped = 0;
        if (coaches.Count > 0)
        {
            var coachIds = coaches.Select(c => c.Id).ToList();

            // Last daily-report date per coach
            var lastReports = await _db.DailyReports
                .Where(r => coachIds.Contains(r.InstructorId))
                .GroupBy(r => r.InstructorId)
                .Select(g => new { InstructorId = g.Key, LastDate = g.Max(r => r.Date) })
                .ToDictionaryAsync(x => x.InstructorId, x => x.LastDate);

            var lastTrackers = await _db.DailyTrackers
                .Where(t => coachIds.Contains(t.InstructorId))
                .GroupBy(t => t.InstructorId)
                .Select(g => new { InstructorId = g.Key, LastAt = g.Max(t => t.CreatedAt) })
                .ToDictionaryAsync(x => x.InstructorId, x => x.LastAt);

            // Dedup: skip coaches reminded in the last 3 days
            var recentRemindedIds = await _db.Notifications
                .Where(n => coachIds.Contains(n.UserId) && n.Type == "smart_reminder"
                            && n.CreatedAt >= sinceReminder)
                .Select(n => n.UserId)
                .Distinct()
                .ToListAsync();
            var recentReminded = recentRemindedIds.ToHashSet();

            foreach (var c in coaches)
            {
                if (recentReminded.Contains(c.Id))
                {
                    skipped++;
                    continue;
                }

                lastReports.TryGetValue(c.Id, out var lastReport);
                var reportStale = lastReport < sinceReport;
                lastTrackers.TryGetValue(c.Id, out var lastTracker);
                var trackerStale = lastTracker < sinceTracker;

                if (!reportStale && !trackerStale)
                {
                    skipped++;
                    continue;
                }

                string title;
                string body;
                if (reportStale)
                {
                    title = "یادآوری ثبت گزارش روزانه";
                    body = lastReport == default
                        ? "هنوز گزارش روزانه‌ای ثبت نکرده‌اید. لطفاً گزارش‌های خود را در سامانه ثبت کنید."
                        : $"آخرین گزارش روزانه شما به تاریخ {lastReport:yyyy-MM-dd} است. لطفاً گزارش‌های خود را به‌روز نگه دارید.";
                }
                else
                {
                    title = "یادآوری ردیاب روزانه";
                    body = "چند روز است ردیاب روزانه خود را تکمیل نکرده‌اید. لطفاً ردیاب امروز را ثبت کنید.";
                }

                await _notifications.CreateAsync(c.Id, "smart_reminder", title, body);
                sent++;
                result.Add(new
                {
                    coachId = c.Id,
                    coachName = NamePresenter.Present(c.Name, c.Gender, canSeeFullNames || viewerId == c.Id),
                    kind = reportStale ? "report" : "tracker",
                    lastReport = lastReport == default ? null : (DateTime?)lastReport,
                    lastTracker = lastTracker == default ? null : (DateTime?)lastTracker
                });
            }
        }

        return new
        {
            sent,
            skipped,
            branchId = branchIds is { Length: > 0 } ? (int?)branchIds[0] : null,
            branchIds,
            reminded = result
        };
    }

    public async Task<object> GetStrategicOverviewAsync()
    {
        var now = DateTime.UtcNow;
        var since30 = now.AddDays(-30);
        var since7 = now.AddDays(-7);
        var since3 = now.AddDays(-3);
        var monthStart = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        var prevMonthStart = monthStart.AddMonths(-1);
        var trendStart = now.AddDays(-56);

        // ---- Organization totals ----
        var branchCount = await _db.Branches.CountAsync();
        var activeUsers = await _db.Users.CountAsync(u => u.Active);
        var coachCount = await _db.Users.CountAsync(u =>
            u.Active && (RoleNames.CoachLike.Contains(u.Role) || RoleNames.CoachLike.Contains(u.SecondRole!) && u.SecondRoleStatus == "approved" || u.Roles.Any(r => RoleNames.CoachLike.Contains(r.Role) && r.Status == "approved")));
        var students = await _db.People.CountAsync();
        var totalSessions = await _db.Sessions.CountAsync();
        var pendingApprovals = await _db.Users.CountAsync(u => u.ApprovalStatus == "pending");
        var recognitions = await _db.Users.SumAsync(u => (int?)u.RecognitionsCount) ?? 0;

        // ---- Month over month ----
        var reportsMonth = await _db.DailyReports.CountAsync(r => r.Date >= monthStart);
        var reportsPrevMonth = await _db.DailyReports.CountAsync(r =>
            r.Date >= prevMonthStart && r.Date < monthStart);
        var monthDelta = reportsPrevMonth > 0
            ? Math.Round(100.0 * (reportsMonth - reportsPrevMonth) / reportsPrevMonth, 1)
            : (reportsMonth > 0 ? 100.0 : 0);
        var evalsMonth = await _db.Evaluations.CountAsync(e => e.CreatedAt >= monthStart);
        var sessionsMonth = await _db.Sessions.CountAsync(s => s.CreatedAt >= monthStart);

        // ---- Weekly trend (last 8 weeks) ----
        var reportDates = await _db.DailyReports
            .Where(r => r.Date >= trendStart)
            .Select(r => r.Date)
            .ToListAsync();
        var trackerDates = await _db.DailyTrackers
            .Where(t => t.CreatedAt >= trendStart)
            .Select(t => t.CreatedAt)
            .ToListAsync();
        var weekStart = now.AddDays(-7);
        var weeklyTrend = new List<object>();
        for (var i = 7; i >= 0; i--)
        {
            var from = weekStart.AddDays(-7 * i);
            var to = from.AddDays(7);
            weeklyTrend.Add(new
            {
                week = from.ToString("yyyy-MM-dd"),
                reports = reportDates.Count(d => d >= from && d < to),
                trackers = trackerDates.Count(d => d >= from && d < to)
            });
        }

        // ---- Branch ranking (last 30 days) ----
        var branches = await _db.Branches
            .OrderBy(b => b.Name)
            .Select(b => new { b.Id, b.Name })
            .ToListAsync();
        // مربیان فعال (شعبۀ اصلی + شعبه‌های اضافی برای چندشعبگی).
        var activeCoachesAll = await _db.Users
            .Where(u => u.Active && (RoleNames.CoachLike.Contains(u.Role) || RoleNames.CoachLike.Contains(u.SecondRole!) && u.SecondRoleStatus == "approved" || u.Roles.Any(r => RoleNames.CoachLike.Contains(r.Role) && r.Status == "approved")))
            .Select(u => new { u.Id, u.BranchId })
            .ToListAsync();
        var allCoachIds = activeCoachesAll.Select(c => c.Id).ToList();
        var extraCoachBranches = await _db.UserBranches
            .Where(ub => allCoachIds.Contains(ub.UserId))
            .Select(ub => new { ub.UserId, ub.BranchId })
            .ToListAsync();
        var reportsByBranch = await _db.DailyReports
            .Where(r => r.Date >= since30)
            .GroupBy(r => r.BranchId)
            .Select(g => new { BranchId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.BranchId, x => x.Count);
        // Active coaches are counted by the coach's CURRENT branch (User.BranchId),
        // so active <= coaches always holds even if report.BranchId drifted.
        var activeCoachIds = await _db.DailyReports
            .Where(r => r.Date >= since30)
            .Select(r => r.InstructorId)
            .Distinct()
            .ToListAsync();
        // شمارش هر مربی در شعبۀ اصلی + شعبه‌های اضافی‌اش (چندشعبگی) — در حافظه.
        var activeCoachIdSet = activeCoachIds.ToHashSet();
        var extraByUser = extraCoachBranches
            .GroupBy(e => e.UserId)
            .ToDictionary(g => g.Key, g => g.Select(x => x.BranchId).ToList());
        var coachesByBranch = new Dictionary<int, int>();
        var activeCoachesByBranch = new Dictionary<int, int>();
        foreach (var c in activeCoachesAll)
        {
            var isActive = activeCoachIdSet.Contains(c.Id);
            void Add(int bid)
            {
                coachesByBranch[bid] = coachesByBranch.GetValueOrDefault(bid) + 1;
                if (isActive) activeCoachesByBranch[bid] = activeCoachesByBranch.GetValueOrDefault(bid) + 1;
            }
            if (c.BranchId is { } b) Add(b);
            if (extraByUser.TryGetValue(c.Id, out var extras))
            {
                foreach (var eb in extras.Where(eb => eb != c.BranchId)) Add(eb);
            }
        }

        var branchRanking = branches.Select(b =>
        {
            var coaches = coachesByBranch.GetValueOrDefault(b.Id);
            var reports = reportsByBranch.GetValueOrDefault(b.Id);
            var active = activeCoachesByBranch.GetValueOrDefault(b.Id);
            var rate = coaches > 0 ? Math.Round(100.0 * active / coaches, 1) : 0;
            return new
            {
                branchId = b.Id,
                branchName = b.Name,
                coaches,
                reports30d = reports,
                activeCoaches = active,
                activityRatePercent = rate
            };
        })
        .OrderByDescending(x => x.activityRatePercent)
        .ThenByDescending(x => x.reports30d)
        .ToList();

        // ---- Alerts ----
        var reportedRecently = await _db.DailyReports
            .Where(r => r.Date >= since7)
            .Select(r => r.InstructorId)
            .Distinct()
            .ToListAsync();
        var trackedRecently = await _db.DailyTrackers
            .Where(t => t.CreatedAt >= since3)
            .Select(t => t.InstructorId)
            .Distinct()
            .ToListAsync();
        var coachesNoReport7d = await _db.Users.CountAsync(u =>
            u.Active && (RoleNames.CoachLike.Contains(u.Role) || RoleNames.CoachLike.Contains(u.SecondRole!) && u.SecondRoleStatus == "approved" || u.Roles.Any(r => RoleNames.CoachLike.Contains(r.Role) && r.Status == "approved"))
            && !reportedRecently.Contains(u.Id));
        var coachesNoTracker3d = await _db.Users.CountAsync(u =>
            u.Active && (RoleNames.CoachLike.Contains(u.Role) || RoleNames.CoachLike.Contains(u.SecondRole!) && u.SecondRoleStatus == "approved" || u.Roles.Any(r => RoleNames.CoachLike.Contains(r.Role) && r.Status == "approved"))
            && !trackedRecently.Contains(u.Id));

        return new
        {
            generatedAt = now,
            organization = new
            {
                branches = branchCount,
                activeUsers,
                coaches = coachCount,
                students,
                totalSessions,
                pendingApprovals,
                recognitions
            },
            monthly = new
            {
                from = monthStart.ToString("yyyy-MM-dd"),
                reports = reportsMonth,
                prevMonthReports = reportsPrevMonth,
                deltaPercent = monthDelta,
                evaluations = evalsMonth,
                sessions = sessionsMonth
            },
            weeklyTrend,
            branchRanking,
            alerts = new
            {
                coachesNoReport7d,
                coachesNoTracker3d,
                pendingApprovals
            }
        };
    }
}
