using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Extensions;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

/// <summary>فاز ۳ — پیگیری سیاست‌ها (ستاد تعریف می‌کند، شعب پیشرفت اجرا را ثبت می‌کنند).</summary>
[ApiController]
[Route("api/policies")]
public class PoliciesController : MorabbiControllerBase
{
    private readonly IPolicyService _policyService;

    public PoliciesController(IMorabbiUserService userService, IPolicyService policyService)
        : base(userService)
    {
        _policyService = policyService;
    }

    [HttpGet]
    public async Task<IActionResult> GetList([FromQuery] string? status)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        return Ok(await _policyService.GetListAsync(status, SessionRole(current), current.BranchId ?? CurrentBranchId));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        var policy = await _policyService.GetAsync(id);
        return policy is null ? NotFound() : Ok(policy);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] UpsertPolicyRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        if (CurrentRole is not ("admin" or "manager"))
        {
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        }
        var created = await _policyService.CreateAsync(request, current.Id);
        return created is null ? BadRequest() : Ok(created);
    }

    [HttpPatch("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] PolicyPatchRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        if (CurrentRole is not ("admin" or "manager"))
        {
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        }
        var updated = await _policyService.UpdateAsync(id, request);
        return updated is null ? NotFound() : Ok(updated);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        if (CurrentRole != "admin")
        {
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        }
        var ok = await _policyService.DeleteAsync(id);
        return ok ? Ok(new { deleted = true }) : NotFound();
    }

    /// <summary>ثبت درصد پیشرفت اجرا برای یک شعبه (مدیر شعبه برای خود، admin/manager برای هر شعبه).</summary>
    [HttpPut("{id:int}/progress")]
    public async Task<IActionResult> SetProgress(int id, [FromBody] PolicyBranchProgressRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        if (!IsStaff)
        {
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        }
        var role = SessionRole(current);
        var userBranchIds = RoleNames.BranchAdmins.Contains(role)
            ? UserBranchScope.Resolve(current, role).Ids
            : (current.BranchId ?? CurrentBranchId) is { } b ? new[] { b } : null;
        var result = await _policyService.SetBranchProgressAsync(id, request, role, userBranchIds);
        return result is null ? NotFound() : Ok(result);
    }
}
