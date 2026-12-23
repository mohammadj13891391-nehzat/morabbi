using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Extensions;
using EducationalPlatform.Morabbi.Application.Filters;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

/// <summary>
/// مدیریت کاربران از سوی مدیر. پیش از این فقط «تأیید/رد» وجود داشت و ستون Active
/// از هیچ مسیری تغییر نمی‌کرد؛ این سرویس ویرایش، غیرفعال‌سازی و حذف مشروط را اضافه می‌کند.
/// چندنقشی: هر نقش تکمیلی یک ردیف در Morabbi_user_roles دارد؛ ستون‌های قدیمی
/// «نقش دوم» هم برای سازگاری نگه داشته می‌شوند.
/// </summary>
public class UserAdminService : IUserAdminService
{
    private readonly AppDbContext _db;
    private readonly IAuditService _audit;

    public UserAdminService(AppDbContext db, IAuditService audit)
    {
        _db = db;
        _audit = audit;
    }

    private IQueryable<MorabbiUser> UsersWithRoles() =>
        _db.Users.Include(u => u.Branch).Include(u => u.Roles).Include(u => u.UserBranches);

    public async Task<UserListResult> ListAsync(UserListQuery query)
    {
        var page = query.Page < 1 ? 1 : query.Page;
        var size = query.PageSize is < 1 or > 200 ? 25 : query.PageSize;

        // شمارنده‌های بالا همیشه سراسری‌اند تا فیلتر، تصویر جمعیت را نبندد.
        var pendingCount = await _db.Users.CountAsync(u => u.ApprovalStatus == RoleNames.Pending);
        var inactiveCount = await _db.Users.CountAsync(u => !u.Active);
        var missingBranchCount = await _db.Users.CountAsync(UserFilters.MissingBranch);
        var pendingSecondRoleCount = await _db.Users.CountAsync(u =>
            u.SecondRoleStatus == RoleNames.Pending || u.Roles.Any(r => r.Status == RoleNames.Pending));

        var q = UsersWithRoles();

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
                || u.SecondRole == role && u.SecondRoleStatus == RoleNames.Approved
                || u.Roles.Any(r => r.Role == role && r.Status == RoleNames.Approved));
        }
        if (query.BranchId.HasValue)
        {
            q = q.Where(UserFilters.InBranch(query.BranchId.Value));
        }
        if (query.BranchIds is not null)
        {
            // Empty-safe: مدیران شعبهٔ بی‌شعبه هیچ ردیفی نمی‌بینند (نه سراسری).
            q = query.BranchIds.Length == 0
                ? q.Where(u => false)
                : q.Where(UserFilters.InBranches(query.BranchIds));
        }
        if (!string.IsNullOrWhiteSpace(query.ApprovalStatus))
        {
            var status = query.ApprovalStatus.Trim();
            q = q.Where(u => u.ApprovalStatus == status);
        }
        if (query.OnlyMissingBranch)
        {
            q = q.Where(UserFilters.MissingBranch);
        }
        if (!query.IncludeInactive)
        {
            q = q.Where(u => u.Active);
        }

        var total = await q.CountAsync();
        var rows = await q
            .OrderBy(u => u.Name)
            .Skip((page - 1) * size)
            .Take(size)
            .ToListAsync();

        return new UserListResult(rows.Select(u => ToItem(u, query.ViewerSeesFullNames, query.ViewerId)).ToList(), total, pendingCount,
            missingBranchCount, inactiveCount, pendingSecondRoleCount);
    }

    public async Task<UserListItemDto?> GetAsync(int id, bool viewerSeesFullNames = false, int viewerId = 0)
    {
        var user = await UsersWithRoles().FirstOrDefaultAsync(u => u.Id == id);
        return user is null ? null : ToItem(user, viewerSeesFullNames, viewerId);
    }

    public async Task<MorabbiUser?> FindRawAsync(int id) =>
        await _db.Users.Include(u => u.Roles).FirstOrDefaultAsync(u => u.Id == id);

    public async Task<List<BranchManagerDto>> GetBranchManagersAsync(int branchId)
    {
        // مسئولین = کاربرانی که یکی از نقش‌های مدیرانۀ شعبه را دارند (اصلی، دوم یا تکمیلی)
        // و به آن شعبه متصل‌اند (شعبهٔ اصلی یا جدول پیوت چندشعبه‌ای).
        var users = await UsersWithRoles()
            .AsNoTracking()
            .Where(u => u.Active
                && (u.BranchId == branchId || u.UserBranches.Any(b => b.BranchId == branchId)))
            .ToListAsync();

        return users
            .Where(u => u.ActiveRoles().Any(r =>
                r is RoleNames.BranchManager or RoleNames.BranchExecManager))
            .Select(u =>
            {
                var role = u.ActiveRoles().First(r =>
                    r is RoleNames.BranchManager or RoleNames.BranchExecManager);
                return new BranchManagerDto(u.Id, u.Name, u.Phone, role);
            })
            .OrderBy(m => m.Role == RoleNames.BranchManager ? 0 : 1)
            .ThenBy(m => m.Name)
            .ToList();
    }

    public async Task<UserListItemDto> UpdateAsync(int id, UpdateUserRequest request, string actorName, bool viewerSeesFullNames = false, int viewerId = 0)
    {
        var user = await UsersWithRoles().FirstOrDefaultAsync(u => u.Id == id)
            ?? throw new KeyNotFoundException("کاربر پیدا نشد.");

        if (!string.IsNullOrWhiteSpace(request.Name))
        {
            user.Name = request.Name.Trim();
        }

        await ApplyBranchesAsync(user, request);

        // جنسیت — برای نمایش «آقای/خانم + نام خانوادگی». رشتهٔ خالی = حذف.
        if (request.Gender is not null)
        {
            var g = request.Gender.Trim().ToLowerInvariant();
            user.Gender = g is "male" or "female" ? g : null;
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
            if (RoleNames.RequiresBranch.Contains(role) && !user.BranchId.HasValue)
            {
                throw new InvalidOperationException("این نقش نیازمند شعبه است؛ پیش از تغییر نقش، شعبه را تعیین کنید.");
            }
            var old = user.Role;
            user.Role = role;
            // نقش جدید دیگر نباید به‌عنوان نقش تکمیلی هم ثبت باشد.
            DropRoleRow(user, role);
            if (user.SecondRole == role)
            {
                ClearSecondRole(user);
            }
            await _audit.LogAsync("role.change_primary", user.Id, null, actorName, old, role, "تغییر نقش اصلی");
        }

        if (request.SecondRoleStatus is not null && string.IsNullOrWhiteSpace(request.SecondRole)
            && user.SecondRole is not null)
        {
            await SetRoleStatusAsync(user, user.SecondRole, request.SecondRoleStatus, actorName);
        }
        else if (!string.IsNullOrWhiteSpace(request.SecondRole))
        {
            await ApplySecondRoleAsync(user, request.SecondRole, request.SecondRoleStatus, actorName);
        }

        // نقش درخواستیِ ثبت‌نام: مقدار = تغییر، رشتهٔ خالی = حذف (بازخورد: اصلاح اشتباه کاربر).
        if (request.RequestedRole is not null)
        {
            await SetRequestedRoleAsync(user, request.RequestedRole, actorName);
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

        // نقش‌های سراسری (مدیر کل/مدیر/مسئول قرآن) بی‌شعبه‌اند — هر شعبه‌ای پاک می‌شود.
        EnforceBranchlessIfGlobal(user);

        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return ToItem(user, viewerSeesFullNames, viewerId);
    }

    /// <summary>
    /// هم‌راستایی شعبه‌ها با درخواست مدیر: مجموعهٔ کاملِ <c>BranchIds</c> (یا ستون قدیمی
    /// تک‌شعبه) نوشته می‌شود؛ اولین مورد = شعبهٔ اصلی، بقیه در جدول user_branches.
    /// </summary>
    private async Task ApplyBranchesAsync(MorabbiUser user, UpdateUserRequest request)
    {
        // رشتهٔ خالی/آرایهٔ خالی = حذف همهٔ شعبه؛ null = دست‌نخورده؛ وگرنه فهرست کامل.
        var requested = request.BranchIds is not null
            ? request.BranchIds.Where(b => b > 0).Distinct().ToList()
            : request.BranchId.HasValue ? new List<int> { request.BranchId.Value } : null;
        if (requested is null) return;

        // خانوادۀ مربی فقط یک شعبه (داده‌های تربیتی‌شان به یک شعبه تعلق می‌گیرد).
        if (requested.Count > 1 && user.ActiveRoles().Any(RoleNames.RequiresBranch.Contains))
        {
            throw new InvalidOperationException("خانوادۀ مربی فقط می‌تواند به یک شعبه متصل باشد.");
        }

        if (requested.Count > 0)
        {
            var exists = await _db.Branches.Where(b => requested.Contains(b.Id)).CountAsync();
            if (exists != requested.Count)
            {
                throw new InvalidOperationException("شعبۀ انتخابی در سامانه وجود ندارد.");
            }
        }

        var oldSummary = string.Join(",", (new List<int> { user.BranchId ?? -1 })
            .Concat(user.UserBranches.Select(ub => ub.BranchId)).OrderBy(x => x));
        var newSummary = string.Join(",", requested);
        if (oldSummary == newSummary) return;

        user.BranchId = requested.Count > 0 ? requested[0] : null;
        user.UserBranches.RemoveAll(ub => !requested.Contains(ub.BranchId));
        foreach (var bid in requested.Skip(1))
        {
            if (!user.UserBranches.Any(ub => ub.BranchId == bid))
            {
                user.UserBranches.Add(new UserBranch { UserId = user.Id, BranchId = bid });
            }
        }

        await _audit.LogAsync("user.branches", user.Id, null, user.Name, oldSummary, newSummary, "تغییر شعبه‌های کاربر");
    }

    /// <summary>اگر نقش مؤثرِ کاربر سراسری است، باید بی‌شعبه باشد (شعبهٔ اصلی + اضافی).</summary>
    private static void EnforceBranchlessIfGlobal(MorabbiUser user)
    {
        if (!RoleNames.IsGlobalScope(user.EffectiveRole())) return;
        if (user.BranchId is not null) user.BranchId = null;
        if (user.UserBranches.Count > 0)
        {
            user.UserBranches.Clear();
        }
    }

    public async Task<UserListItemDto> SetActiveAsync(int id, bool active, string actorName, bool viewerSeesFullNames = false, int viewerId = 0)
    {
        var user = await UsersWithRoles().FirstOrDefaultAsync(u => u.Id == id)
            ?? throw new KeyNotFoundException("کاربر پیدا نشد.");
        var old = user.Active;
        user.Active = active;
        user.UpdatedAt = DateTime.UtcNow;
        await _audit.LogAsync(active ? "user.activate" : "user.deactivate", user.Id, null, actorName,
            old.ToString(), active.ToString(), null);
        await _db.SaveChangesAsync();
        return ToItem(user, viewerSeesFullNames, viewerId);
    }

    public async Task<UserListItemDto> SetSecondRoleAsync(int id, string? role, string? status, string actorName)
    {
        var user = await UsersWithRoles().FirstOrDefaultAsync(u => u.Id == id)
            ?? throw new KeyNotFoundException("کاربر پیدا نشد.");
        await ApplySecondRoleAsync(user, role, status, actorName);
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return ToItem(user);
    }

    /// <inheritdoc />
    public async Task<UserRolesResult> ManageRoleAsync(int id, ManageRoleRequest request, string actorName)
    {
        var user = await UsersWithRoles().FirstOrDefaultAsync(u => u.Id == id)
            ?? throw new KeyNotFoundException("کاربر پیدا نشد.");
        var role = request.Role?.Trim() ?? string.Empty;
        if (!RoleNames.IsKnown(role)) throw new InvalidOperationException("نقش انتخابی معتبر نیست.");

        var status = string.IsNullOrWhiteSpace(request.Status) ? RoleNames.Approved : request.Status.Trim();
        if (status is not (RoleNames.Pending or RoleNames.Approved or RoleNames.Rejected))
        {
            throw new InvalidOperationException("وضعیت نقش معتبر نیست.");
        }
        if (role == user.Role && status == RoleNames.Approved)
        {
            throw new InvalidOperationException("این نقش اصلی کاربر است و نیازی به اعطا ندارد.");
        }
        await SetRoleStatusAsync(user, role, status, actorName);
        EnforceBranchlessIfGlobal(user);
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return new UserRolesResult(RoleItems(user), user.ActiveRoles(), MessageFor(status));
    }

    /// <inheritdoc />
    public async Task<UserRolesResult> RevokeRoleAsync(int id, string role, string actorName)
    {
        var user = await UsersWithRoles().FirstOrDefaultAsync(u => u.Id == id)
            ?? throw new KeyNotFoundException("کاربر پیدا نشد.");
        var key = role?.Trim() ?? string.Empty;
        if (!RoleNames.IsKnown(key)) throw new InvalidOperationException("نقش انتخابی معتبر نیست.");
        if (key == user.Role)
        {
            throw new InvalidOperationException("نقش اصلی را از این مسیر نمی‌توان عزل کرد؛ ابتدا نقش اصلی را تغییر دهید.");
        }

        var row = user.Roles.FirstOrDefault(r => r.Role == key);
        if (row is null && user.SecondRole != key)
        {
            throw new InvalidOperationException("این نقش برای کاربر ثبت نشده است.");
        }
        UserRoleWriter.Revoke(_db, user, key, actorName);

        await _audit.LogAsync("role.revoke", user.Id, null, actorName, key, null, "عزل نقش تکمیلی");
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return new UserRolesResult(RoleItems(user), user.ActiveRoles(), $"نقش «{RoleNames.Label(key)}» عزل شد.");
    }

    /// <inheritdoc />
    public async Task<List<UserRoleItemDto>> ListRolesAsync(int id)
    {
        var user = await UsersWithRoles().FirstOrDefaultAsync(u => u.Id == id)
            ?? throw new KeyNotFoundException("کاربر پیدا نشد.");
        return RoleItems(user);
    }

    /// <inheritdoc />
    public async Task<UserListItemDto> SetRequestedRoleAsync(int id, string? requestedRole, string actorName)
    {
        var user = await UsersWithRoles().FirstOrDefaultAsync(u => u.Id == id)
            ?? throw new KeyNotFoundException("کاربر پیدا نشد.");
        await SetRequestedRoleAsync(user, requestedRole, actorName);
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return ToItem(user);
    }

    /// <summary>
    /// اصلاح/حذف «نقش درخواستی» ثبت‌نام. اگر حساب هنوز تأیید نشده باشد، تغییر نقش درخواستی
    /// بلافاصله نقش اصلی را هم هم‌راستا می‌کند (تا مدیر بعد از تأیید، همان نقش را ببیند).
    /// </summary>
    private async Task SetRequestedRoleAsync(MorabbiUser user, string? requestedRole, string actorName)
    {
        var value = requestedRole?.Trim() ?? string.Empty;
        if (value.Length == 0)
        {
            var oldCleared = user.RequestedRole;
            user.RequestedRole = null;
            await _audit.LogAsync("role.requested_clear", user.Id, null, actorName, oldCleared, null,
                "حذف نقش درخواستی توسط مدیر");
            return;
        }
        if (!RoleNames.IsKnown(value)) throw new InvalidOperationException("نقش درخواستی معتبر نیست.");
        if (RoleNames.RequiresBranch.Contains(value) && !user.BranchId.HasValue)
        {
            throw new InvalidOperationException(
                $"نقش «{RoleNames.Label(value)}» نیازمند شعبه است؛ پیش از ثبت، شعبۀ فرد را تعیین کنید.");
        }

        var old = user.RequestedRole;
        user.RequestedRole = value;
        // حساب در انتظار تأیید: نقش اصلی هنوز قطعیت ندارد، پس با نقش درخواستی جدید هم‌راستا می‌شود.
        if (user.ApprovalStatus == RoleNames.Pending && user.Role != value)
        {
            var oldPrimary = user.Role;
            user.Role = value;
            DropRoleRow(user, value);
            if (user.SecondRole == value) ClearSecondRole(user);
            await _audit.LogAsync("role.change_primary", user.Id, null, actorName, oldPrimary, value,
                "هم‌راستایی با نقش درخواستی جدید");
        }
        await _audit.LogAsync("role.requested_change", user.Id, null, actorName, old, value, "تغییر نقش درخواستی");
    }

    private async Task ApplySecondRoleAsync(MorabbiUser user, string? role, string? status, string actorName)
    {
        if (string.IsNullOrWhiteSpace(role) || role.Equals("none", StringComparison.OrdinalIgnoreCase))
        {
            var old = user.SecondRole;
            ClearSecondRole(user);
            await _audit.LogAsync("role.revoke", user.Id, null, actorName, old, null, "حذف نقش دوم");
            return;
        }

        var second = role.Trim();
        if (!RoleNames.IsKnown(second)) throw new InvalidOperationException("نقش دوم انتخابی معتبر نیست.");
        if (second == user.Role) throw new InvalidOperationException("این نقش، همان نقش اصلی کاربر است.");
        if (RoleNames.RequiresBranch.Contains(second) && !user.BranchId.HasValue)
        {
            throw new InvalidOperationException("این نقش دوم نیازمند شعبه است؛ پیش از فعال‌سازی، شعبهٔ کاربر را تعیین کنید.");
        }
        await SetRoleStatusAsync(user, second, string.IsNullOrWhiteSpace(status) ? RoleNames.Pending : status, actorName);
    }

    /// <summary>
    /// تک‌نقطهٔ نوشتن وضعیت یک نقش تکمیلی + ممیزی. نوشتن فیزیکی با <see cref="UserRoleWriter"/>.
    /// </summary>
    private async Task SetRoleStatusAsync(MorabbiUser user, string role, string status, string actorName)
    {
        if (status is not (RoleNames.Pending or RoleNames.Approved or RoleNames.Rejected))
        {
            throw new InvalidOperationException("وضعیت نقش معتبر نیست.");
        }
        if (RoleNames.RequiresBranch.Contains(role) && !user.BranchId.HasValue)
        {
            throw new InvalidOperationException("این نقش نیازمند شعبه است؛ پیش از فعال‌سازی، شعبهٔ کاربر را تعیین کنید.");
        }

        var oldStatus = UserRoleWriter.Set(user, role, status, actorName);
        await _audit.LogAsync(
            status == RoleNames.Approved ? "role.grant" : status == RoleNames.Pending ? "role.request" : "role.reject",
            user.Id, null, actorName, $"{role}:{oldStatus ?? "—"}", $"{role}:{status}", null);
    }

    private void DropRoleRow(MorabbiUser user, string role) => UserRoleWriter.Drop(_db, user, role);

    private static void ClearSecondRole(MorabbiUser user) => UserRoleWriter.Clear(user);

    private static string MessageFor(string status) => status switch
    {
        RoleNames.Approved => "نقش فعال شد؛ کاربر می‌تواند بدون خروج به آن سوییچ کند.",
        RoleNames.Pending => "درخواست نقش ثبت شد و در انتظار تأیید مدیر است.",
        _ => "درخواست نقش رد شد."
    };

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
        _db.UserRoles.RemoveRange(_db.UserRoles.Where(r => r.UserId == id));
        _db.UserBranches.RemoveRange(_db.UserBranches.Where(b => b.UserId == id));

        _db.Users.Remove(user);
        await _audit.LogAsync("user.delete", id, null, actorName, user.Name, null, "حساب حذف شد");
        await _db.SaveChangesAsync();
        return new DeleteUserResult(true, false, 0, $"حساب «{user.Name}» حذف شد.");
    }

    private static List<UserRoleItemDto> RoleItems(MorabbiUser u) => UserRoleWriter.Items(u);

    private static int[] BranchIdsOf(MorabbiUser u)
    {
        var ids = new List<int>();
        if (u.BranchId.HasValue) ids.Add(u.BranchId.Value);
        if (u.UserBranches is not null)
        {
            foreach (var ub in u.UserBranches)
            {
                if (ub is not null && ub.BranchId > 0 && !ids.Contains(ub.BranchId))
                {
                    ids.Add(ub.BranchId);
                }
            }
        }
        return ids.ToArray();
    }

    /// <summary>
    /// DTO ردیف کاربر. نام نمایشی (<c>DisplayName</c>) با قانون حریم خصوصی ساخته می‌شود:
    /// مدیر کل/مدیر و خودِ کاربر نام کامل می‌بینند؛ بقیه «آقای/خانم + نام خانوادگی».
    /// </summary>
    private static UserListItemDto ToItem(MorabbiUser u, bool viewerSeesFullNames = false, int viewerId = 0)
    {
        var canSeeFull = viewerSeesFullNames || (viewerId > 0 && viewerId == u.Id);
        return new UserListItemDto(
            u.Id, u.Name, u.Phone, u.NationalId, u.Role, u.SecondRole, u.SecondRoleStatus,
            u.RequestedRole, u.BranchId, u.Branch?.Name, u.TrainingLoop, u.ApprovalStatus, u.Active,
            u.CreatedAt, u.SecondRoleRequestedAt, RoleItems(u), u.ActiveRoles(),
            u.Gender, BranchIdsOf(u),
            NamePresenter.Present(u.Name, u.Gender, canSeeFull));
    }
}
