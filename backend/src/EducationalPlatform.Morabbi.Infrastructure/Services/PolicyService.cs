using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

/// <summary>فاز ۳ — پیگیری سیاست‌ها: تعریف سیاست ستادی + ابلاغ به شعب + رصد پیشرفت اجرا.</summary>
public class PolicyService : IPolicyService
{
    private readonly AppDbContext _db;
    private readonly INotificationService _notifications;
    private readonly INehzatHubClient _nehzatHub;

    public PolicyService(AppDbContext db, INotificationService notifications, INehzatHubClient nehzatHub)
    {
        _db = db;
        _notifications = notifications;
        _nehzatHub = nehzatHub;
    }

    private static int PriorityWeight(string p) => p switch
    {
        "HIGH" => 3,
        "MED" => 2,
        _ => 1
    };

    public async Task<object> GetListAsync(string? status, string role, int? userBranchId)
    {
        var isStaff = role is "admin" or "manager" or "branch_manager" or "branch_exec_manager" or "evaluator"
            or "brothers_skills_supervisor" or "sisters_skills_supervisor"
            or "quran_officer" or "quran_officer_brothers" or "quran_officer_sisters";

        var query = _db.Policies.AsQueryable();
        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(p => p.Status == status.Trim().ToLowerInvariant());
        else if (!isStaff)
            query = query.Where(p => p.Status == "active");

        var policies = await query
            .Select(p => new
            {
                p.Id,
                p.Title,
                p.Description,
                p.Category,
                p.Status,
                p.Priority,
                p.StartDate,
                p.DueDate,
                p.CreatedAt,
                OwnerName = p.Owner != null ? p.Owner.Name : null,
                Rollouts = p.Branches.Select(b => new
                {
                    b.BranchId,
                    branchName = b.Branch!.Name,
                    b.ProgressPercent,
                    b.Notes,
                    b.UpdatedAt
                }).ToList()
            })
            .ToListAsync();

        var today = DateTime.UtcNow.Date;
        var result = policies
            .Select(p =>
            {
                var assigned = p.Rollouts.Count;
                var avg = assigned > 0
                    ? Math.Round(p.Rollouts.Average(r => (double)r.ProgressPercent), 1)
                    : 0;
                return new
                {
                    p.Id,
                    p.Title,
                    p.Description,
                    p.Category,
                    p.Status,
                    p.Priority,
                    p.StartDate,
                    p.DueDate,
                    p.CreatedAt,
                    p.OwnerName,
                    branchesAssigned = assigned,
                    avgProgress = avg,
                    completedBranches = p.Rollouts.Count(r => r.ProgressPercent >= 100),
                    isOverdue = p.DueDate != null && p.DueDate < today && p.Status == "active",
                    // شعبهٔ کاربر (برای نقش‌های غیر ستادی) یا همهٔ سطرها برای staff
                    rollouts = isStaff
                        ? p.Rollouts.OrderByDescending(r => r.ProgressPercent)
                        : p.Rollouts.Where(r => r.BranchId == userBranchId)
                };
            })
            .OrderByDescending(x => PriorityWeight(x.Priority))
            .ThenByDescending(x => x.CreatedAt)
            .ToList();

        return new { policies = result, total = result.Count };
    }

    public async Task<object?> GetAsync(int id)
    {
        var p = await _db.Policies
            .Include(x => x.Owner)
            .Include(x => x.Branches).ThenInclude(b => b.Branch)
            .FirstOrDefaultAsync(x => x.Id == id);
        if (p == null) return null;

        return new
        {
            p.Id,
            p.Title,
            p.Description,
            p.Category,
            p.Status,
            p.Priority,
            p.StartDate,
            p.DueDate,
            p.CreatedAt,
            p.UpdatedAt,
            ownerName = p.Owner?.Name,
            rollouts = p.Branches
                .OrderByDescending(b => b.ProgressPercent)
                .Select(b => new
                {
                    branchId = b.BranchId,
                    branchName = b.Branch?.Name,
                    progressPercent = b.ProgressPercent,
                    b.Notes,
                    updatedAt = b.UpdatedAt
                })
                .ToList()
        };
    }

    public async Task<object?> CreateAsync(UpsertPolicyRequest request, int ownerId)
    {
        if (string.IsNullOrWhiteSpace(request.Title)) return null;

        var branchIds = request.BranchIds is { Count: > 0 }
            ? request.BranchIds.Distinct().ToList()
            : await _db.Branches.Select(b => b.Id).ToListAsync();

        var policy = new Policy
        {
            Title = request.Title.Trim(),
            Description = request.Description?.Trim(),
            Category = NormalizeCategory(request.Category),
            Status = NormalizeStatus(request.Status, "active"),
            Priority = NormalizePriority(request.Priority),
            StartDate = request.StartDate ?? DateTime.UtcNow,
            DueDate = request.DueDate,
            OwnerId = ownerId
        };
        foreach (var bid in branchIds)
            policy.Branches.Add(new PolicyBranch { BranchId = bid });

        _db.Policies.Add(policy);
        await _db.SaveChangesAsync();

        // ابلاغ: به مدیر شعبه و مربیان شعب هدف اعلان می‌رود (همۀ نقش‌های فعال — اصلی/دوم/تکمیلی).
        // چندشعبگی: کاربری که در شعبۀ اصلی یا یکی از شعبه‌های اضافی‌اش هدف باشد، اعلان می‌گیرد.
        var notifyUsers = await _db.Users
            .Where(u => u.Active
                && ((u.BranchId != null && branchIds.Contains(u.BranchId ?? -1))
                    || u.UserBranches.Any(ub => branchIds.Contains(ub.BranchId)))
                && (RoleNames.BranchStaff.Contains(u.Role)
                    || RoleNames.BranchStaff.Contains(u.SecondRole!)
                    || u.Roles.Any(r => r.Status == RoleNames.Approved
                        && RoleNames.BranchStaff.Contains(r.Role))))
            .Select(u => new
            {
                u.Id,
                u.Phone,
                u.Role,
                u.SecondRole,
                u.SecondRoleStatus,
                ExtraRoles = u.Roles
                    .Where(r => r.Status == RoleNames.Approved)
                    .Select(r => r.Role).ToList()
            })
            .ToListAsync();
        foreach (var uid in notifyUsers.Select(u => u.Id))
        {
            await _notifications.CreateAsync(uid, "policy",
                "سیاست جدید ابلاغ شد",
                $"«{policy.Title}» — لطفاً اجرای آن را در شعبه پیگیری کنید.");
        }
        // کانال یکپارچه‌سازی: مدیران شعبه در هَب نهضت-پلاس هم مطلع می‌شوند
        foreach (var u in notifyUsers.Where(u =>
                     u.Role == RoleNames.BranchManager || u.Role == RoleNames.BranchExecManager
                       || (u.SecondRoleStatus == RoleNames.Approved
                           && RoleNames.BranchAdmins.Contains(u.SecondRole!))
                       || u.ExtraRoles.Contains(RoleNames.BranchManager)
                       || u.ExtraRoles.Contains(RoleNames.BranchExecManager)))
        {
            await _nehzatHub.NotifyAsync(u.Phone, "info", "ابلاغ سیاست ستادی",
                $"سیاست «{policy.Title}» برای شعبه شما ابلاغ شد.", "/policies");
        }

        return await GetAsync(policy.Id);
    }

    public async Task<object?> UpdateAsync(int id, PolicyPatchRequest request)
    {
        var policy = await _db.Policies
            .Include(p => p.Branches)
            .FirstOrDefaultAsync(p => p.Id == id);
        if (policy == null) return null;

        if (!string.IsNullOrWhiteSpace(request.Title)) policy.Title = request.Title.Trim();
        if (request.Description != null) policy.Description = request.Description.Trim();
        if (!string.IsNullOrWhiteSpace(request.Category)) policy.Category = NormalizeCategory(request.Category);
        if (!string.IsNullOrWhiteSpace(request.Status)) policy.Status = NormalizeStatus(request.Status, policy.Status);
        if (!string.IsNullOrWhiteSpace(request.Priority)) policy.Priority = NormalizePriority(request.Priority);
        if (request.StartDate != null) policy.StartDate = request.StartDate.Value;
        if (request.DueDate != null) policy.DueDate = request.DueDate;
        policy.UpdatedAt = DateTime.UtcNow;

        // افزودن شعب جدید به ابلاغ (حذف شعب قبلی عمدًا انجام نمی‌شود تا تاریخچه پیشرفت نرود)
        if (request.BranchIds is { Count: > 0 })
        {
            var existing = policy.Branches.Select(b => b.BranchId).ToHashSet();
            foreach (var bid in request.BranchIds.Distinct().Where(b => !existing.Contains(b)))
                policy.Branches.Add(new PolicyBranch { BranchId = bid });
        }

        await _db.SaveChangesAsync();
        return await GetAsync(id);
    }

    public async Task<bool> DeleteAsync(int id)
    {
        var policy = await _db.Policies.FindAsync(id);
        if (policy == null) return false;
        _db.Policies.Remove(policy);
        await _db.SaveChangesAsync();
        return true;
    }

    public async Task<object?> SetBranchProgressAsync(int policyId, PolicyBranchProgressRequest request,
        string role, int[]? userBranchIds)
    {
        // مدیران شعبه فقط روی شعبه‌های خودشان (اصلی + اضافی)؛ admin/manager هر شعبه‌ای
        var isCentral = role is "admin" or "manager";
        if (!isCentral
            && !(RoleNames.BranchAdmins.Contains(role)
                && userBranchIds is { Length: > 0 } && userBranchIds.Contains(request.BranchId)))
            return null;

        var rollout = await _db.PolicyBranches
            .FirstOrDefaultAsync(b => b.PolicyId == policyId && b.BranchId == request.BranchId);
        if (rollout == null)
        {
            var exists = await _db.Policies.AnyAsync(p => p.Id == policyId);
            if (!exists) return null;
            rollout = new PolicyBranch { PolicyId = policyId, BranchId = request.BranchId };
            _db.PolicyBranches.Add(rollout);
        }

        rollout.ProgressPercent = Math.Clamp(request.Percent, 0, 100);
        if (request.Notes != null) rollout.Notes = request.Notes.Trim();
        rollout.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return await GetAsync(policyId);
    }

    private static string NormalizeCategory(string? c)
    {
        var v = c?.Trim().ToLowerInvariant();
        return v is "training" or "evaluation" or "culture" or "admin" ? v : "other";
    }

    private static string NormalizeStatus(string? s, string fallback)
    {
        var v = s?.Trim().ToLowerInvariant();
        return v is "draft" or "active" or "completed" or "archived" ? v : fallback;
    }

    private static string NormalizePriority(string? p)
    {
        var v = p?.Trim().ToUpperInvariant();
        return v is "HIGH" or "MED" or "LOW" ? v : "MED";
    }
}
