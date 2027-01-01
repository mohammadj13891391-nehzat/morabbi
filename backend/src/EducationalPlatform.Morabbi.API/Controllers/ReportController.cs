using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

[ApiController]
[Route("api/reports")]
public class ReportController : MorabbiControllerBase
{
    private readonly IDailyReportService _reportService;

    public ReportController(IMorabbiUserService userService, IDailyReportService reportService)
        : base(userService)
    {
        _reportService = reportService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] int? branchId)
    {
        if (branchId.HasValue)
        {
            if (!IsStaff)
            {
                return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
            }
            return Ok(await _reportService.GetByBranchAsync(branchId.Value));
        }
        if (IsStaff)
        {
            return Ok(await _reportService.GetAllAsync());
        }
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        return Ok(await _reportService.GetByInstructorAsync(current.Id));
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        var report = await _reportService.FindByIdAsync(id);
        if (report is null)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        if (!IsStaff && report.InstructorId != (await GetCurrentUserAsync())?.Id)
        {
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        }
        return Ok(report);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateDailyReportRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        if (!CanSetStatus(request.Status, null))
        {
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        }
        try
        {
            var report = await _reportService.CreateAsync(current.Id, request);
            return Ok(new { report });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateDailyReportRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        var report = await _reportService.FindByIdAsync(id);
        if (report is null)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        // «اصلاح گزارش»: نویسنده، یا مدیرِ همان شعبه (مدیر شعبه/اجرایی)، یا ستاد (مدیر/مدیرکل).
        // ارزیاب و سایر نقش‌ها دیگر حق ویرایش سندِ دیگران را ندارند.
        if (!await CanEditDocumentAsync(report.InstructorId, report.BranchId))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new
            {
                message = "فقط نویسنده یا مدیر (شعبۀ خودش / ستاد) می‌تواند این گزارش را ویرایش کند."
            });
        }
        if (!CanSetStatus(request.Status, report.Status))
        {
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        }
        try
        {
            var updated = await _reportService.UpdateAsync(id, request, current.Id);
            // نویسنده باخبر می‌شود که سندش (به‌دست مدیر) ویرایش شده — جزئیات در تاریخچه.
            if (updated.InstructorId != current.Id)
            {
                await _reportService.NotifyInstructorEditedAsync(id, current.Id, current.Name, updated.Subject);
            }
            return Ok(new { report = updated });
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }

    /// <summary>تاریخچۀ ویرایش‌های این گزارش — برای نویسنده و مدیران دیدنی است.</summary>
    [HttpGet("{id}/revisions")]
    public async Task<IActionResult> GetRevisions(int id)
    {
        var current = await GetCurrentUserAsync();
        var report = await _reportService.FindByIdAsync(id);
        if (report is null)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        if (report.InstructorId != current?.Id && !await CanEditDocumentAsync(report.InstructorId, report.BranchId))
        {
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        }
        var revisions = await _reportService.GetRevisionsAsync(id);
        return Ok(revisions.Select(r => new DocumentRevisionDto(
            r.Id, r.EditorId, r.Editor?.Name ?? "—", r.Summary, r.Changes, r.CreatedAt)));
    }

    /// <summary>
    /// آیا کاربر جاری حق ویرایش سند (گزارش/طرح درس) را دارد؟
    /// نویسنده همیشه؛ مدیر کل/مدیر سراسری؛ مدیر شعبه فقط برای اسناد شعبۀ خودش.
    /// </summary>
    private async Task<bool> CanEditDocumentAsync(int instructorId, int branchId)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return false;
        if (current.Id == instructorId) return true;
        if (!CanReview) return false;
        if (HasRole(RoleNames.Admin, RoleNames.Manager)) return true;
        var scope = await EffectiveBranchIdsAsync();
        return scope is null || scope.Contains(branchId);
    }

    /// <summary>
    /// گنجینۀ گزارش‌ها — برخلاف گنجینۀ طرح‌ها فقط برای مدیران (branch_manager به بالا).
    /// گزارش، نام متربی و جزئیات حلقه را دارد؛ عمومی‌کردنش حریم خصوصی را می‌شکند.
    /// </summary>
    [HttpGet("models")]
    [Authorize(Roles = "branch_manager,branch_exec_manager,manager,admin")]
    public async Task<IActionResult> GetModels()
    {
        return Ok(await _reportService.GetModelsAsync());
    }

    [HttpPut("{id}/model")]
    [Authorize(Roles = "branch_manager,branch_exec_manager,manager,admin")]
    public async Task<IActionResult> ToggleModel(int id, [FromBody] MarkModelRequest? request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        try
        {
            var report = await _reportService.ToggleModelAsync(id, request?.Note, current.Id);
            return Ok(new { report, message = report.IsModel ? "گزارش به گنجینۀ الگوها اضافه شد." : "علامت الگو برداشته شد." });
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }

    [HttpPost("{id}/return")]
    [Authorize(Roles = "branch_manager,branch_exec_manager,manager,admin")]
    public async Task<IActionResult> Return(int id, [FromBody] ReturnReportRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        try
        {
            await _reportService.ReturnAsync(id, current.Id, request.Comment);
            return Ok(new { message = "گزارش بازمگردانده شد." });
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }
}
