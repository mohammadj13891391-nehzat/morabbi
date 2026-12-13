using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

/// <summary>
/// مدیریت کاربران از سوی مدیر. پیش از این فقط «تأیید/رد» وجود داشت و ستون Active
/// از هیچ مسیری تغییر نمی‌کرد؛ این سرویس ویرایش، غیرفعال‌سازی و حذف مشروط را اضافه می‌کند.
/// </summary>
public class UserAdminService : IUserAdminService
{
    private readonly AppDbContext _db;

    public UserAdminService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<UserListResult> ListAsync(UserListQuery query)
    {
        var page = query.Page < 1 ? 1 : query.Page;
        var size = query.PageSize is < 1 or > 200 ? 25 : query.PageSize;

        // شمارنده‌های بالا همیشه سراسری‌اند تا فیلتر، تصویر جمعیت را نبندد.
        var pendingCount = await _db.Users.CountAsync(u => u.ApprovalStatus == RoleNames.Pending);
        var inactiveCount = await _db.Users.CountAsync(u => !u.Active);
        var missingBranchCount = await _db.Users.CountAsync(u =>
            u.Active && !u.BranchId.HasValue
            && (RoleNames.RequiresBranch.Contains(u.Role)
                || u.SecondRoleStatus == RoleNames.Approved && RoleNames.RequiresBranch.Contains(u.SecondRole!)));
        var pendingSecondRoleCount = await _db.Users.CountAsync(u => u.SecondRoleStatus == RoleNames.Pending);

        var q = _db.Users.Include(u => u.Branch).AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.Trim();
            q = q.Where(u => u.Name.Contains(s) || u.Phone.Contains(s)
                || (u.NationalId != null && u.NationalId.Contains(s)));
        }
        if (!string.IsNullOrWhiteSpace(query.Role))
        {
            var role = query.Role.Trim();
            q = q.Where(u => u.Role == role
                || u.SecondRole == role && u.SecondRoleStatus == RoleNames.Approved);
        }
        if (query.BranchId.HasValue)
        {
            q = q.Where(u => u.BranchId == query.BranchId);
        }
        if (!string.IsNullOrWhiteSpace(query.ApprovalStatus))
        {
            var status = query.ApprovalStatus.Trim();
            q = q.Where(u => u.ApprovalStatus == status);
        }
        if (query.OnlyMissingBranch)
        {
            q = q.Where(u => u.Active && !u.BranchId.HasValue
                && (RoleNames.RequiresBranch.Contains(u.Role)
                    || u.SecondRoleStatus == RoleNames.Approved && RoleNames.RequiresBranch.Contains(u.SecondRole!)));
        }
        if (!query.IncludeInactive)
        {
            q = q.Where(u => u.Active);
        }

        var total = await q.CountAsync();
        var items = await q
            .OrderBy(u => u.Name)
            .Skip((page - 1) * size)
            .Take(size)
            .Select(u => ToItem(u))
            .ToListAsync();

        return new UserListResult(items, total, pendingCount, missingBranchCount, inactiveCount, pendingSecondRoleCount);
    }

    public async Task<UserListItemDto?> GetAsync(int id)
    {
        var user = await _db.Users.Include(u => u.Branch).FirstOrDefaultAsync(u => u.Id == id);
        return user is null ? null : ToItem(user);
    }

    public async Task<MorabbiUser?> FindRawAsync(int id) =>
        await _db.Users.FirstOrDefaultAsync(u => u.Id == id);

    public async Task<UserListItemDto> UpdateAsync(int id, UpdateUserRequest request, string actorName)
    {
        var user = await _db.Users.Include(u => u.Branch).FirstOrDefaultAsync(u => u.Id == id)
            ?? throw new KeyNotFoundException("کاربر پیدا نشد.");

        if (!string.IsNullOrWhiteSpace(request.Name))
        {
            user.Name = request.Name.Trim();
        }

        if (request.BranchId.HasValue && request.BranchId.Value != user.BranchId)
        {
            if (!await _db.Branches.AnyAsync(b => b.Id == request.BranchId.Value))
            {
                throw new InvalidOperationException("شعبۀ انتخابی در سامانه وجود ندارد.");
            }
            user.BranchId = request.BranchId;
        }
        if (request.MaktabId.HasValue)
        {
            if (!await _db.Maktabs.AnyAsync(m => m.Id == request.MaktabId.Value))
            {
                throw new InvalidOperationException("مکتب انتخابی در سامانه وجود ندارد.");
            }
            user.MaktabId = request.MaktabId;
        }

        if (request.TrainingLoop is not null)
        {
            user.TrainingLoop = string.IsNullOrWhiteSpace(request.TrainingLoop) ? null : request.TrainingLoop.Trim();
        }

        // نقش اصلی — با همان قاعدهٔ «این نقش شعبه می‌خواهد».
        if (!string.IsNullOrWhiteSpace(request.Role) && request.Role != user.Role)
        {
            var role = request.Role.Trim();
            if (!RoleNames.IsKnown(role))
            {
                throw new InvalidOperationException("نقش انتخابی معتبر نیست.");
            }
            var branchId = user.BranchId;
            if (RoleNames.RequiresBranch.Contains(role) && !branchId.HasValue)
            {
                throw new InvalidOperationException("این نقش نیازمند شعبه است؛ پیش از تغییر نقش، شعبه را تعیین کنید.");
            }
            user.Role = role;
            user.RequestedRole = role;
            if (user.SecondRole == role)
            {
                // نقش تکراری نباشد: نقش دوم حذف می‌شود.
                ClearSecondRole(user);
            }
        }

        if (request.SecondRoleStatus is not null && string.IsNullOrWhiteSpace(request.SecondRole)
            && user.SecondRole is not null)
        {
            SetSecondRoleInternal(user, user.SecondRole, request.SecondRoleStatus, actorName);
        }
        else if (!string.IsNullOrWhiteSpace(request.SecondRole))
        {
            SetSecondRoleInternal(user, request.SecondRole, request.SecondRoleStatus, actorName);
        }

        if (request.Active.HasValue && request.Active.Value != user.Active)
        {
            user.Active = request.Active.Value;
        }
        if (!string.IsNullOrWhiteSpace(request.ApprovalStatus))
        {
            var status = request.ApprovalStatus.Trim();
            if (status is not (RoleNames.Pending or RoleNames.Approved or RoleNames.Rejected))
            {
                throw new InvalidOperationException("وضعیت تأیید معتبر نیست.");
            }
            user.ApprovalStatus = status;
            if (status == RoleNames.Approved)
            {
                user.ApprovedBy ??= actorName;
                user.ApprovedAt ??= DateTime.UtcNow;
            }
        }

        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return ToItem(user);
    }

    public async Task<UserListItemDto> SetActiveAsync(int id, bool active, string actorName)
    {
        var user = await _db.Users.Include(u => u.Branch).FirstOrDefaultAsync(u => u.Id == id)
            ?? throw new KeyNotFoundException("کاربر پیدا نشد.");
        user.Active = active;
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return ToItem(user);
    }

    public async Task<UserListItemDto> SetSecondRoleAsync(int id, string? role, string? status, string actorName)
    {
        var user = await _db.Users.Include(u => u.Branch).FirstOrDefaultAsync(u => u.Id == id)
            ?? throw new KeyNotFoundException("کاربر پیدا نشد.");
        SetSecondRoleInternal(user, role, status, actorName);
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return ToItem(user);
    }

    private static void SetSecondRoleInternal(MorabbiUser user, string? role, string? status, string actorName)
    {
        if (string.IsNullOrWhiteSpace(role) || role.Equals("none", StringComparison.OrdinalIgnoreCase))
        {
            ClearSecondRole(user);
            return;
        }

        var second = role.Trim();
        if (!RoleNames.IsKnown(second))
        {
            throw new InvalidOperationException("نقش دوم انتخابی معتبر نیست.");
        }
        if (second == user.Role)
        {
            throw new InvalidOperationException("این نقش، همان نقش اصلی کاربر است.");
        }
        if (RoleNames.RequiresBranch.Contains(second) && !user.BranchId.HasValue)
        {
            throw new InvalidOperationException("این نقش دوم نیازمند شعبه است؛ پیش از فعال‌سازی، شعبهٔ کاربر را تعیین کنید.");
        }

        user.SecondRole = second;
        user.SecondRoleStatus = string.IsNullOrWhiteSpace(status) ? RoleNames.Pending : status.Trim();
        if (user.SecondRoleStatus is not (RoleNames.Pending or RoleNames.Approved or RoleNames.Rejected))
        {
            throw new InvalidOperationException("وضعیت نقش دوم معتبر نیست.");
        }
        user.SecondRoleRequestedAt ??= DateTime.UtcNow;
        user.SecondRoleApprovedBy = user.SecondRoleStatus == RoleNames.Approved ? actorName : user.SecondRoleApprovedBy;
    }

    private static void ClearSecondRole(MorabbiUser user)
    {
        user.SecondRole = null;
        user.SecondRoleStatus = null;
        user.SecondRoleRequestedAt = null;
        user.SecondRoleApprovedBy = null;
    }

    public async Task<DeleteUserResult> DeleteAsync(int id, string actorName)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == id)
            ?? throw new KeyNotFoundException("کاربر پیدا نشد.");

        if (user.Role is RoleNames.Admin or RoleNames.Manager)
        {
            var otherAdmins = await _db.Users.CountAsync(u =>
                u.Id != id && u.Active && (u.Role == RoleNames.Admin || u.Role == RoleNames.Manager));
            if (otherAdmins == 0)
            {
                return new DeleteUserResult(false, true, 0,
                    "این تنها مدیر فعال سامانه است؛ حذف آن باعث می‌شود کسی نتواند مدیریت کند. ابتدا مدیر دیگری بسازید.");
            }
        }

        // سابقهٔ تربیتی نباید با حذف کاربر از بین برود.
        var blocking =
            await _db.DailyReports.CountAsync(r => r.InstructorId == id || r.EvaluatorId == id) +
            await _db.LessonPlans.CountAsync(p => p.InstructorId == id || p.EvaluatorId == id) +
            await _db.Evaluations.CountAsync(e => e.EvaluatorId == id) +
            await _db.Sessions.CountAsync(s => s.InstructorId == id) +
            await _db.Tasks.CountAsync(t => t.InstructorId == id) +
            await _db.DailyTrackers.CountAsync(t => t.InstructorId == id) +
            await _db.PointTransactions.CountAsync(p => p.UserId == id) +
            await _db.Recognitions.CountAsync(r => r.UserId == id) +
            await _db.Comments.CountAsync(c => c.AuthorId == id) +
            await _db.Policies.CountAsync(p => p.OwnerId == id);

        if (blocking > 0)
        {
            return new DeleteUserResult(false, true, blocking,
                $"این فرد {blocking} رکورد تربیتی (گزارش، طرح درس، ارزیابی، امتیاز یا یادداشت) دارد و حذف نمی‌شود. " +
                "با «غیرفعال‌سازی» دسترسی او را ببندید تا سابقه‌اش بماند.");
        }

        // رکوردهای بی‌ارزش (اعلان‌ها و اشتراک پوش) قابل حذف‌اند.
        // RemoveRange به‌جای ExecuteDeleteAsync — تا InMemory (تست) هم پشتیبانی کند.
        _db.Notifications.RemoveRange(_db.Notifications.Where(n => n.UserId == id));
        _db.PushSubscriptions.RemoveRange(_db.PushSubscriptions.Where(p => p.UserId == id));

        _db.Users.Remove(user);
        await _db.SaveChangesAsync();
        return new DeleteUserResult(true, false, 0, $"حساب «{user.Name}» حذف شد.");
    }

    private static UserListItemDto ToItem(MorabbiUser u) => new(
        u.Id, u.Name, u.Phone, u.NationalId, u.Role, u.SecondRole, u.SecondRoleStatus,
        u.RequestedRole, u.BranchId, u.Branch?.Name, u.TrainingLoop, u.ApprovalStatus, u.Active,
        u.CreatedAt, u.SecondRoleRequestedAt);
}
