using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Extensions;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

/// <summary>
/// مدیریت افراد توسط مدیر: فهرست + ویرایش (نام، نقش، نقش دوم، شعبه، حلقه) +
/// غیرفعال‌سازی + حذف مشروط. (پیش از این فهرست کاربران زیر مسیر گیج‌کنندۀ
/// <c>api/books/users</c> بود و هیچ مسیر ویرایش یا حذف وجود نداشت.)
/// </summary>
[ApiController]
[Route("api/users")]
public class UsersController : MorabbiControllerBase
{
    private const string Managers = "admin,manager";
    private const string ApproverRoles = "admin,manager,branch_manager,branch_exec_manager";

    private readonly IUserAdminService _users;

    public UsersController(IMorabbiUserService userService, IUserAdminService users)
        : base(userService)
    {
        _users = users;
    }

    [HttpGet]
    [Authorize(Roles = ApproverRoles)]
    public async Task<IActionResult> List(
        [FromQuery] string? search,
        [FromQuery] string? role,
        [FromQuery] int? branchId,
        [FromQuery] string? approvalStatus,
        [FromQuery] bool onlyMissingBranch = false,
        [FromQuery] bool includeInactive = true,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return NoBranchScope();
        int[]? myBranchIds = null;
        // مدیران شعبه فقط افراد شعبه‌های خودشان را می‌بینند (چندشعبگی)؛ بی‌شعبه = هیچ (نه سراسری).
        if (!HasRole(RoleNames.Admin, RoleNames.Manager))
        {
            var scope = UserBranchScope.Resolve(current, SessionRole(current));
            if (scope.IsNone) return NoBranchScope();
            if (!scope.IsGlobal)
            {
                myBranchIds = scope.BranchIds.ToArray();
                branchId = null; // دامنه از myBranchIds می‌آید
            }
        }

        var result = await _users.ListAsync(new UserListQuery(
            search, role, branchId, approvalStatus, onlyMissingBranch, includeInactive, page, pageSize,
            ViewerSeesFullNames: HasRole(RoleNames.Admin, RoleNames.Manager),
            BranchIds: myBranchIds,
            ViewerId: current.Id));
        return Ok(result);
    }

    [HttpGet("pending-second-roles")]
    [Authorize(Roles = ApproverRoles)]
    public async Task<IActionResult> PendingSecondRoles()
    {
        return Ok(await _userService.GetPendingSecondRoleRequestsAsync());
    }

    /// <summary>
    /// مسئولین شعبهٔ کاربر جاری — برای کارت «ارتباط با مسؤول شعبه» (بازخورد #۲۰).
    /// هر کاربر واردشده می‌تواند مسئولین شعبۀ خودش را ببیند.
    /// </summary>
    [HttpGet("me/branch-managers")]
    public async Task<IActionResult> MyBranchManagers()
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        if (current.BranchId is not { } branchId) return Ok(Array.Empty<BranchManagerDto>());
        return Ok(await _users.GetBranchManagersAsync(branchId));
    }

    [HttpGet("{id:int}")]
    [Authorize(Roles = ApproverRoles)]
    public async Task<IActionResult> Get(int id)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return NoBranchScope();
        var user = await _users.GetAsync(id, HasRole(RoleNames.Admin, RoleNames.Manager), current.Id);
        return user is null ? NotFound(GenericErrorMessages.NotFound) : Ok(user);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = Managers)]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateUserRequest request)
    {
        var current = await GetCurrentUserAsync();
        try
        {
            return Ok(await _users.UpdateAsync(id, request, current?.Name ?? "system"));
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>فعال/غیرفعال کردن دسترسی (قابل بازگشت؛ داده‌ها می‌ماند).</summary>
    [HttpPatch("{id:int}/active")]
    [Authorize(Roles = Managers)]
    public async Task<IActionResult> SetActive(int id, [FromBody] ActiveRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current?.Id == id)
        {
            return BadRequest(new { message = "نمی‌توانید حساب خودتان را غیرفعال کنید." });
        }
        try
        {
            return Ok(await _users.SetActiveAsync(id, request.Active, current?.Name ?? "system"));
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }

    /// <summary>دادن / کم‌کردن / تعیین تکلیف نقش دوم (تأیید مدیر).</summary>
    [HttpPatch("{id:int}/second-role")]
    [Authorize(Roles = Managers)]
    public async Task<IActionResult> SetSecondRole(int id, [FromBody] SecondRoleRequest request)
    {
        var current = await GetCurrentUserAsync();
        try
        {
            return Ok(await _users.SetSecondRoleAsync(id, request.Role, request.Status, current?.Name ?? "system"));
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>حذف فیزیکی فقط اگر فرد رکورد تربیتی نداشته باشد؛ وگرنه غیرفعال‌سازی پیشنهاد می‌شود.</summary>
    [HttpDelete("{id:int}")]
    [Authorize(Roles = Managers)]
    public async Task<IActionResult> Delete(int id)
    {
        var current = await GetCurrentUserAsync();
        if (current?.Id == id)
        {
            return BadRequest(new { message = "نمی‌توانید حساب خودتان را حذف کنید." });
        }
        var result = await _users.DeleteAsync(id, current?.Name ?? "system");
        return result.Deleted ? Ok(result) : StatusCode(StatusCodes.Status409Conflict, result);
    }

    /// <summary>همۀ نقش‌های یک کاربر با وضعیت (نقش اصلی + تکمیلی‌ها).</summary>
    [HttpGet("{id:int}/roles")]
    [Authorize(Roles = ApproverRoles)]
    public async Task<IActionResult> ListRoles(int id)
    {
        try
        {
            return Ok(await _users.ListRolesAsync(id));
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }

    /// <summary>
    /// اعطای نقش تکمیلی (یا ثبت آن به‌عنوان درخواست در انتظار).
    /// مسئول شعبه فقط برای افراد شعبۀ خودش.
    /// </summary>
    [HttpPost("{id:int}/roles")]
    [Authorize(Roles = "admin,manager,branch_manager,branch_exec_manager")]
    public async Task<IActionResult> GrantRole(int id, [FromBody] ManageRoleRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (!await CanManage(id)) return Forbid();
        try
        {
            return Ok(await _users.ManageRoleAsync(id, request, current?.Name ?? "system"));
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>عزل یک نقش تکمیلی (نقش اصلی از این مسیر عزل نمی‌شود).</summary>
    [HttpDelete("{id:int}/roles/{role}")]
    [Authorize(Roles = "admin,manager,branch_manager,branch_exec_manager")]
    public async Task<IActionResult> RevokeRole(int id, string role)
    {
        var current = await GetCurrentUserAsync();
        if (!await CanManage(id)) return Forbid();
        try
        {
            return Ok(await _users.RevokeRoleAsync(id, role, current?.Name ?? "system"));
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>تغییر یا حذف «نقش درخواستی» ثبت‌نام (role خالی = حذف).</summary>
    [HttpPatch("{id:int}/requested-role")]
    [Authorize(Roles = Managers)]
    public async Task<IActionResult> SetRequestedRole(int id, [FromBody] RequestedRoleRequest request)
    {
        var current = await GetCurrentUserAsync();
        try
        {
            return Ok(await _users.SetRequestedRoleAsync(id, request.Role, current?.Name ?? "system"));
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>مدیران شعبه (مسئول + مدیر اجرایی) فقط روی افراد شعبه‌های خودشان (چندشعبگی) عمل می‌کنند.</summary>
    private async Task<bool> CanManage(int id)
    {
        if (HasRole(RoleNames.Admin, RoleNames.Manager)) return true;
        var current = await GetCurrentUserAsync();
        if (current is null || !RoleNames.BranchAdmins.Contains(SessionRole(current))) return false;
        var scope = UserBranchScope.Resolve(current, SessionRole(current));
        if (scope.IsGlobal || scope.IsNone) return false; // Empty-safe: بی‌شعبه = هیچ دسترسی (نه سراسری)
        var target = await _users.FindRawAsync(id);
        if (target is null) return false;
        return (target.BranchId is { } tb && scope.Contains(tb))
            || target.UserBranches is not null
               && target.UserBranches.Any(ub => ub is not null && scope.Contains(ub.BranchId));
    }

    public record ActiveRequest(bool Active);
    public record SecondRoleRequest(string? Role, string? Status);
    public record RequestedRoleRequest(string? Role);
}
