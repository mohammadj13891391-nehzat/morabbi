using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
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
    private const string ApproverRoles = "admin,manager,branch_manager";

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
        // مسئول شعبه فقط افراد شعبهٔ خودش را می‌بیند.
        if (!HasRole(RoleNames.Admin, RoleNames.Manager))
        {
            var current = await GetCurrentUserAsync();
            branchId = current?.BranchId ?? CurrentBranchId;
            if (branchId is null)
            {
                return BadRequest(new { message = "شعبۀ شما در سامانه ثبت نشده است. برای دیدن فهرست افراد، مدیر باید شعبهٔ شما را تعیین کند." });
            }
        }

        var result = await _users.ListAsync(new UserListQuery(
            search, role, branchId, approvalStatus, onlyMissingBranch, includeInactive, page, pageSize));
        return Ok(result);
    }

    [HttpGet("pending-second-roles")]
    [Authorize(Roles = ApproverRoles)]
    public async Task<IActionResult> PendingSecondRoles()
    {
        return Ok(await _userService.GetPendingSecondRoleRequestsAsync());
    }

    [HttpGet("{id:int}")]
    [Authorize(Roles = ApproverRoles)]
    public async Task<IActionResult> Get(int id)
    {
        var user = await _users.GetAsync(id);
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

    public record ActiveRequest(bool Active);
    public record SecondRoleRequest(string? Role, string? Status);
}
