using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Extensions;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

[ApiController]
[Route("api/training-report")]
[Authorize]
public class TrainingReportController : MorabbiControllerBase
{
    private readonly ITrainingReportService _reports;

    public TrainingReportController(ITrainingReportService reports, IMorabbiUserService userService)
        : base(userService)
    {
        _reports = reports;
    }

    /// <summary>گزارش آماری تربیتی (هفتگی/دو هفتگی/ماهانه).</summary>
    [HttpGet]
    [Authorize(Roles = "admin,manager,branch_manager,branch_exec_manager")]
    public async Task<IActionResult> Get([FromQuery] string period = "week", [FromQuery] int? branchId = null)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        var role = SessionRole(current);
        // مدیران شعبه فقط شعبه‌های خودشان (چندشعبگی)
        var actorBranchIds = RoleNames.BranchAdmins.Contains(role)
            ? UserBranchScope.Resolve(current, role).Ids
            : CurrentBranchId is { } bid ? new[] { bid } : null;

        var digest = await _reports.GetDigestAsync(
            period,
            branchId is { } b ? new[] { b } : null,
            role,
            actorBranchIds);
        return Ok(digest);
    }

    /// <summary>ارسال دستی گزارش به مدیر/مسئول شعبه.</summary>
    [HttpPost("send")]
    [Authorize(Roles = RoleNames.AdminManager)]
    public async Task<IActionResult> Send([FromQuery] string period = "week")
    {
        var result = await _reports.SendDigestAsync(period);
        return Ok(result);
    }
}
