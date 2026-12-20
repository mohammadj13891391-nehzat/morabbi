using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Extensions;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

[ApiController]
[Route("api")]
public class ExportController : MorabbiControllerBase
{
    private readonly IExportService _exportService;
    private readonly IDailyReportService _reportService;
    private readonly ILessonPlanService _planService;

    public ExportController(
        IMorabbiUserService userService,
        IExportService exportService,
        IDailyReportService reportService,
        ILessonPlanService planService)
        : base(userService)
    {
        _exportService = exportService;
        _reportService = reportService;
        _planService = planService;
    }

    [HttpGet("export")]
    public async Task<IActionResult> Export([FromQuery] string type = "reports")
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        var file = await _exportService.GetCsvAsync(type, current.Id, SessionRole(current), CurrentBranchId);
        return File(file.Content, file.ContentType, file.FileName);
    }

    [HttpGet("reports/{id}/pdf")]
    public async Task<IActionResult> ReportPdf(int id)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        var report = await _reportService.FindByIdAsync(id);
        if (report is null) return NotFound(GenericErrorMessages.NotFound);
        if (!IsStaff && report.InstructorId != current.Id)
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        try
        {
            var file = await _exportService.GetReportPdfAsync(id);
            return File(file.Content, file.ContentType, file.FileName);
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }

    [HttpGet("lesson-plans/{id}/pdf")]
    public async Task<IActionResult> LessonPlanPdf(int id)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        var plan = await _planService.FindByIdAsync(id);
        if (plan is null) return NotFound(GenericErrorMessages.NotFound);
        if (!IsStaff && plan.InstructorId != current.Id)
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        try
        {
            var file = await _exportService.GetLessonPlanPdfAsync(id);
            return File(file.Content, file.ContentType, file.FileName);
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }

    [HttpGet("reports/monthly-pdf")]
    [Authorize(Roles = "admin,manager,branch_manager,brothers_skills_supervisor,sisters_skills_supervisor,quran_officer,quran_officer_brothers,quran_officer_sisters")]
    public async Task<IActionResult> MonthlyPdf([FromQuery] int year, [FromQuery] int month)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        // Empty-safe: مسئول شعبۀ بی‌شعبه نباید گزارش سراسری بگیرد.
        var branchId = HasRole(RoleNames.BranchManager) && !HasRole(RoleNames.Admin, RoleNames.Manager)
            ? (current.BranchId ?? CurrentBranchId ?? NoBranch)
            : CurrentBranchId;
        if (branchId == NoBranch) return NoBranchScope();
        var file = await _exportService.GetMonthlyPdfAsync(year, month, branchId, IsStaff);
        return File(file.Content, file.ContentType, file.FileName);
    }
}
