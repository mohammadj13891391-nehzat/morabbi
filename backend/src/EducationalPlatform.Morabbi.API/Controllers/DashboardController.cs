using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Extensions;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

[ApiController]
[Route("api/dashboard")]
public class DashboardController : MorabbiControllerBase
{
    private readonly IDashboardService _dashboardService;

    public DashboardController(IMorabbiUserService userService, IDashboardService dashboardService)
        : base(userService)
    {
        _dashboardService = dashboardService;
    }

    [HttpGet]
    public async Task<IActionResult> Get()
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        var role = SessionRole(current);
        // مدیران شعبه: شعبه‌های خودشان (یک یا چند). بقیه: همان رفتار پیشین (claim/دیتابیس).
        var branchIds = RoleNames.BranchAdmins.Contains(role)
            ? UserBranchScope.Resolve(current, role).BranchIds.ToArray()
            : (current.BranchId ?? CurrentBranchId) is { } bid ? new[] { bid } : null;
        return Ok(await _dashboardService.GetSummaryAsync(current.Id, role, branchIds));
    }

    [HttpGet("branch-team")]
    public async Task<IActionResult> GetBranchTeam([FromQuery] int? branchId)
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
        var scope = EffectiveBranchIds(current, branchId);
        if (IsNoBranch(scope)) return NoBranchScope();
        var canSeeFull = HasRole(RoleNames.Admin, RoleNames.Manager);
        return Ok(await _dashboardService.GetBranchTeamAsync(scope, current.Id, canSeeFull));
    }

    [HttpGet("weekly-kpis")]
    public async Task<IActionResult> GetWeeklyKpis([FromQuery] int? branchId)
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
        var scope = EffectiveBranchIds(current, branchId);
        if (IsNoBranch(scope)) return NoBranchScope();
        return Ok(await _dashboardService.GetWeeklyKpisAsync(scope));
    }

    [HttpGet("evaluation-metrics")]
    public async Task<IActionResult> GetEvaluationMetrics([FromQuery] int? branchId)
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
        var scope = EffectiveBranchIds(current, branchId);
        if (IsNoBranch(scope)) return NoBranchScope();
        return Ok(await _dashboardService.GetEvaluationMetricsAsync(current.Id, scope));
    }

    /// <summary>مقایسۀ شعب — دید ستادی؛ فقط مدیر/ادمین (بازخورد #17: ماتریس دسترسی‌ها).</summary>
    [HttpGet("branch-comparison")]
    [Authorize(Roles = RoleNames.AdminManager)]
    public async Task<IActionResult> GetBranchComparison()
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        return Ok(await _dashboardService.GetBranchComparisonAsync());
    }

    [HttpPost("smart-reminders")]
    public async Task<IActionResult> SendSmartReminders([FromQuery] int? branchId)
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
        var scope = EffectiveBranchIds(current, branchId);
        if (IsNoBranch(scope)) return NoBranchScope();
        var remindedViewer = current.Id;
        return Ok(await _dashboardService.SendSmartRemindersAsync(scope, remindedViewer,
            HasRole(RoleNames.Admin, RoleNames.Manager)));
    }

    /// <summary>گزارش راهبرده — دید ستادی؛ فقط مدیر/ادمین.</summary>
    [HttpGet("strategic-overview")]
    [Authorize(Roles = RoleNames.AdminManager)]
    public async Task<IActionResult> GetStrategicOverview()
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        return Ok(await _dashboardService.GetStrategicOverviewAsync());
    }

    /// <summary>
    /// دامنۀ مؤثرِ خواندن دادهٔ شعبه‌ای.
    /// مدیر/ادمین: همان پارامتر درخواستی (سراسری یا یک شعبهٔ مشخص).
    /// مدیران شعبه (مسئول شعبه + مدیر اجرایی): همیشه شعبه‌های خودش — بی‌شعبه = «هیچ».
    /// سایر نقش‌های ستادی (ارزیاب/ناظر): شعبهٔ خودش اگر دارد، در غیر این صورت سراسری.
    /// </summary>
    private int[]? EffectiveBranchIds(MorabbiUser current, int? requested)
    {
        var role = SessionRole(current);
        if (role is RoleNames.Admin or RoleNames.Manager)
            return requested.HasValue ? new[] { requested.Value } : null;
        return UserBranchScope.Resolve(current, role).Ids;
    }

    private static bool IsNoBranch(int[]? ids) => ids is { Length: 0 };
}
