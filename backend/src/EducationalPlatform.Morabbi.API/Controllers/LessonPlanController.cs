using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

[ApiController]
[Route("api/lesson-plans")]
public class LessonPlanController : MorabbiControllerBase
{
    private readonly ILessonPlanService _planService;

    public LessonPlanController(IMorabbiUserService userService, ILessonPlanService planService)
        : base(userService)
    {
        _planService = planService;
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
            return Ok(await _planService.GetByBranchAsync(branchId.Value));
        }
        if (IsStaff)
        {
            return Ok(await _planService.GetAllAsync());
        }
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        return Ok(await _planService.GetByInstructorAsync(current.Id));
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        var plan = await _planService.FindByIdAsync(id);
        if (plan is null)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        if (!IsStaff && plan.InstructorId != (await GetCurrentUserAsync())?.Id)
        {
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        }
        return Ok(plan);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateLessonPlanRequest request)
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
            var plan = await _planService.CreateAsync(current.Id, request);
            return Ok(new { lessonPlan = plan });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateLessonPlanRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        var plan = await _planService.FindByIdAsync(id);
        if (plan is null)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        // «اصلاح طرح درس»: نویسنده، یا مدیرِ همان شعبه (مدیر شعبه/اجرایی)، یا ستاد (مدیر/مدیرکل).
        if (!await CanEditDocumentAsync(plan.InstructorId, plan.BranchId))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new
            {
                message = "فقط نویسنده یا مدیر (شعبۀ خودش / ستاد) می‌تواند این طرح درس را ویرایش کند."
            });
        }
        if (!CanSetStatus(request.Status, plan.Status))
        {
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        }
        try
        {
            var updated = await _planService.UpdateAsync(id, request, current.Id);
            // نویسنده باخبر می‌شود که سندش (به‌دست مدیر) ویرایش شده — جزئیات در تاریخچه.
            if (updated.InstructorId != current.Id)
            {
                await _planService.NotifyInstructorEditedAsync(id, current.Id, current.Name, updated.Title);
            }
            return Ok(new { lessonPlan = updated });
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }

    /// <summary>تاریخچۀ ویرایش‌های این طرح درس — برای نویسنده و مدیران دیدنی است.</summary>
    [HttpGet("{id}/revisions")]
    public async Task<IActionResult> GetRevisions(int id)
    {
        var current = await GetCurrentUserAsync();
        var plan = await _planService.FindByIdAsync(id);
        if (plan is null)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        if (plan.InstructorId != current?.Id && !await CanEditDocumentAsync(plan.InstructorId, plan.BranchId))
        {
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        }
        var revisions = await _planService.GetRevisionsAsync(id);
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

    [HttpGet("models")]
    public async Task<IActionResult> GetModels()
    {
        // گنجینۀ الگوها برای همهٔ کاربران وارد-شده readable است
        return Ok(await _planService.GetModelsAsync());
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
            var plan = await _planService.ToggleModelAsync(id, request?.Note, current.Id);
            return Ok(new { lessonPlan = plan, message = plan.IsModel ? "طرح به گنجینۀ الگوها اضافه شد." : "علامت الگو برداشته شد." });
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }

    [HttpPost("{id}/return")]
    [Authorize(Roles = "branch_manager,branch_exec_manager,manager,admin")]
    public async Task<IActionResult> Return(int id, [FromBody] ReturnLessonPlanRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        try
        {
            await _planService.ReturnAsync(id, current.Id, request.Comment);
            return Ok(new { message = "طرح درس بازمگردانده شد." });
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }
}
