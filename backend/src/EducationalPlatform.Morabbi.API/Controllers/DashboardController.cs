using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Interfaces;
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
        var branchId = CurrentRole == "branch_manager" ? (current.BranchId ?? CurrentBranchId) : CurrentBranchId;
        return Ok(await _dashboardService.GetSummaryAsync(current.Id, current.Role, branchId));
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
        var resolved = branchId ?? (CurrentRole == RoleNames.BranchManager ? (current.BranchId ?? CurrentBranchId) : CurrentBranchId);
        if (!resolved.HasValue)
        {
            return BadRequest(new { message = "شعبه مشخص نشده است." });
        }
        return Ok(await _dashboardService.GetBranchTeamAsync(resolved.Value));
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
        int? resolved = branchId;
        if (!resolved.HasValue && CurrentRole == RoleNames.BranchManager)
        {
            resolved = current.BranchId ?? CurrentBranchId;
        }
        return Ok(await _dashboardService.GetWeeklyKpisAsync(resolved));
    }
}
