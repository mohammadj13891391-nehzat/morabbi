using EducationalPlatform.Morabbi.Application.Constants;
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
        var branchId = role == RoleNames.BranchManager ? (current.BranchId ?? CurrentBranchId) : CurrentBranchId;
        return Ok(await _dashboardService.GetSummaryAsync(current.Id, role, branchId));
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
        var scope = EffectiveBranch(current, branchId);
        if (scope == NoBranch) return NoBranchScope();
        return Ok(await _dashboardService.GetBranchTeamAsync(scope));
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
        var scope = EffectiveBranch(current, branchId);
        if (scope == NoBranch) return NoBranchScope();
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
        var scope = EffectiveBranch(current, branchId);
        if (scope == NoBranch) return NoBranchScope();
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
        var scope = EffectiveBranch(current, branchId);
        if (scope == NoBranch) return NoBranchScope();
        return Ok(await _dashboardService.SendSmartRemindersAsync(scope));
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
    /// شعبۀ مؤثر خواندن گزارش. مدیر/ادمین: همان پارامتر درخواستی (سراسری).
    /// مسئول شعبه: همیشه شعبۀ خودش — اگر شعبه نداشته باشد <see cref="NoBranch"/> («هیچ»، نه سراسری).
    /// سایر نقش‌های ستادی (ارزیاب/ناظر): شعبۀ خودش اگر دارد، در غیر این صورت سراسری.
    /// </summary>
    private int? EffectiveBranch(MorabbiUser current, int? requested)
    {
        var role = SessionRole(current);
        if (role is RoleNames.Admin or RoleNames.Manager) return requested;
        var own = current.BranchId ?? CurrentBranchId;
        if (role == RoleNames.BranchManager) return own ?? NoBranch;
        return own;
    }
}
