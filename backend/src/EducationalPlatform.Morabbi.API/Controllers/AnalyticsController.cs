using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Extensions;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

[ApiController]
[Route("api/analytics")]
public class AnalyticsController : MorabbiControllerBase
{
    private readonly IAnalyticsService _analyticsService;

    public AnalyticsController(IMorabbiUserService userService, IAnalyticsService analyticsService)
        : base(userService)
    {
        _analyticsService = analyticsService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAnalysis([FromQuery] string? scope, [FromQuery] int? maktabId)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        return Ok(await _analyticsService.GetAnalysisAsync(current.Id, SessionRole(current),
            EffectiveBranchIds(current), scope, maktabId));
    }

    [HttpGet("charts")]
    public async Task<IActionResult> GetCharts()
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        return Ok(await _analyticsService.GetChartsAsync(current.Id, SessionRole(current),
            EffectiveBranchIds(current)));
    }

    [HttpGet("instructors")]
    [Authorize(Roles = "admin,manager,branch_manager,branch_exec_manager,brothers_skills_supervisor,sisters_skills_supervisor,quran_officer,quran_officer_brothers,quran_officer_sisters")]
    public async Task<IActionResult> GetInstructors([FromQuery] int? branchId, [FromQuery] int? maktabId)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        if (RoleNames.BranchAdmins.Contains(SessionRole(current)))
        {
            var ids = UserBranchScope.Resolve(current, SessionRole(current)).Ids;
            // Empty-safe: مدیران شعبهٔ بی‌شعبه فهرست سراسری نمی‌بینند.
            if (ids is null or { Length: 0 }) return Ok(Array.Empty<object>());
            return Ok(await _analyticsService.GetInstructorsAsync(ids, null));
        }
        return Ok(await _analyticsService.GetInstructorsAsync(
            branchId is { } bid ? new[] { bid } : null, maktabId));
    }

    /// <summary>مدیران شعبه: شعبه‌های خودشان (چندشعبگی). بقیه: همان رفتار پیشین (دیتابیس/claim).</summary>
    private int[]? EffectiveBranchIds(MorabbiUser current)
    {
        var role = SessionRole(current);
        if (RoleNames.BranchAdmins.Contains(role))
        {
            return UserBranchScope.Resolve(current, role).Ids;
        }
        return (current.BranchId ?? CurrentBranchId) is { } bid ? new[] { bid } : null;
    }
}
