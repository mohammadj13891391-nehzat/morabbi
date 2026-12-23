using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Domain.Entities;

namespace EducationalPlatform.Morabbi.Application.Interfaces;

/// <summary>مدیریت کاربران توسط مدیر (پس از تأیید): فهرست، ویرایش، غیرفعال‌سازی، حذف.</summary>
public interface IUserAdminService
{
    Task<UserListResult> ListAsync(UserListQuery query);

    /// <param name="viewerSeesFullNames">بیننده مدیر کل/مدیر است؟ (پنهان‌سازی نام کوچک).</param>
    /// <param name="viewerId">شناسۀ بیننده — نامِ خودش را کامل می‌بیند.</param>
    Task<UserListItemDto?> GetAsync(int id, bool viewerSeesFullNames = false, int viewerId = 0);
    Task<UserListItemDto> UpdateAsync(int id, UpdateUserRequest request, string actorName, bool viewerSeesFullNames = false, int viewerId = 0);
    Task<UserListItemDto> SetActiveAsync(int id, bool active, string actorName, bool viewerSeesFullNames = false, int viewerId = 0);
    Task<UserListItemDto> SetSecondRoleAsync(int id, string? role, string? status, string actorName);

    /// <summary>اعطای نقش تکمیلی (وضعیت پیش‌فرض approved) — چندنقشی واقعی.</summary>
    Task<UserRolesResult> ManageRoleAsync(int id, ManageRoleRequest request, string actorName);

    /// <summary>عزل یک نقش تکمیلی (نقش اصلی از این مسیر عزل نمی‌شود).</summary>
    Task<UserRolesResult> RevokeRoleAsync(int id, string role, string actorName);

    /// <summary>همۀ نقش‌های کاربر با وضعیت — برای صفحهٔ مدیریت کاربران.</summary>
    Task<List<UserRoleItemDto>> ListRolesAsync(int id);

    /// <summary>تغییر/حذف نقش درخواستیِ ثبت‌نام (null/خالی = حذف).</summary>
    Task<UserListItemDto> SetRequestedRoleAsync(int id, string? requestedRole, string actorName);

    Task<DeleteUserResult> DeleteAsync(int id, string actorName);
    Task<MorabbiUser?> FindRawAsync(int id);

    /// <summary>مسئولین (branch_manager / branch_exec_manager) یک شعبه — برای کارت «ارتباط با مسؤول شعبه».</summary>
    Task<List<BranchManagerDto>> GetBranchManagersAsync(int branchId);
}
