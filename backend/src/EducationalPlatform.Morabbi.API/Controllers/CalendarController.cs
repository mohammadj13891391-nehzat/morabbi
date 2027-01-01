using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

/// <summary>
/// فاز ۱ — تقویم و مناسبت‌ها: مناسبت‌های دینی/ملی/بین‌المللی + رویدادهای تربیتی
/// (اردو، جلسه، آزمون) با گردش‌کار «پیشنهاد مربی → تأیید/رد مدیر».
/// دسترسی: admin/manager = سراسری؛ branch_manager = شعبۀ خود (+تأیید/رد)؛ coach = خواندن + پیشنهاد.
/// </summary>
[ApiController]
[Route("api/calendar")]
public class CalendarController : MorabbiControllerBase
{
    private readonly ICalendarService _calendar;

    public CalendarController(IMorabbiUserService userService, ICalendarService calendar)
        : base(userService)
    {
        _calendar = calendar;
    }

    // ---- مناسبت‌ها (فقط خواندن؛ فهرست ثابت ستادی) ----

    [HttpGet("occasions")]
    public async Task<IActionResult> GetOccasions([FromQuery] string? category)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        return Ok(await _calendar.GetOccasionsAsync(category));
    }

    // ---- رویدادها ----

    /// <summary>رویدادهای بازهٔ خواسته‌شده (ISO) — با دامنۀ شعبه‌ایِ کاربر.</summary>
    [HttpGet("events")]
    public async Task<IActionResult> GetEvents(
        [FromQuery] string? from, [FromQuery] string? to, [FromQuery] bool proposedOnly = false)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);

        var scope = await CurrentBranchScopeAsync();
        if (scope.IsNone) return NoBranchScope();
        var role = SessionRole(current);
        var allowed = scope.IsGlobal ? null : scope.BranchIds.ToArray();

        if (proposedOnly)
        {
            // صف تأیید فقط برای مدیر سراسری و مدیران شعبه.
            if (!RoleNames.IsGlobalScope(role) && !RoleNames.BranchAdmins.Contains(role))
                return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
            return Ok(await _calendar.GetProposedEventsAsync(role, allowed));
        }

        return Ok(await _calendar.GetEventsAsync(from, to, role, allowed));
    }

    [HttpGet("events/{id:int}")]
    public async Task<IActionResult> GetEvent(int id)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);

        var ev = await _calendar.GetEventAsync(id);
        if (ev is null) return NotFound();

        var scope = await CurrentBranchScopeAsync();
        if (!scope.IsGlobal && ev.BranchId is { } b && !scope.Contains(b)) return NotFound();
        return Ok(ev);
    }

    /// <summary>ایجاد رویداد — مربی‌خانواده به‌صورت «پیشنهادی»، مدیران/مسئولین به‌صورت فعال.</summary>
    [HttpPost("events")]
    public async Task<IActionResult> CreateEvent([FromBody] CreateCalendarEventRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);

        var role = SessionRole(current);
        if (!RoleNames.IsGlobalScope(role) && !RoleNames.BranchAdmins.Contains(role)
            && !RoleNames.CoachLike.Contains(role))
        {
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        }

        var scope = await CurrentBranchScopeAsync();
        if (scope.IsNone) return NoBranchScope();

        var created = await _calendar.CreateEventAsync(request, role, current.Id,
            scope.IsGlobal ? null : scope.BranchIds.ToArray());
        return created is null
            ? BadRequest(new { message = "ساخت رویداد نامعتبر بود (بررسی عنوان، تاریخ و دامنۀ شعبه)." })
            : Ok(created);
    }

    [HttpPatch("events/{id:int}")]
    public async Task<IActionResult> UpdateEvent(int id, [FromBody] UpdateCalendarEventRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);

        var role = SessionRole(current);
        var scope = await CurrentBranchScopeAsync();
        var updated = await _calendar.UpdateEventAsync(id, request, role, current.Id,
            scope.IsGlobal ? null : scope.BranchIds.ToArray());
        return updated is null
            ? NotFound(new { message = "رویداد یافت نشد یا اجازهٔ ویرایش ندارید." })
            : Ok(updated);
    }

    [HttpDelete("events/{id:int}")]
    public async Task<IActionResult> DeleteEvent(int id)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);

        var role = SessionRole(current);
        var scope = await CurrentBranchScopeAsync();
        var ok = await _calendar.DeleteEventAsync(id, role, scope.IsGlobal ? null : scope.BranchIds.ToArray());
        return ok ? Ok(new { deleted = true }) : NotFound();
    }

    /// <summary>تأیید پیشنهاد (فقط admin/manager و مدیران شعبه در دامنۀ خود).</summary>
    [HttpPost("events/{id:int}/approve")]
    public async Task<IActionResult> ApproveEvent(int id)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);

        var role = SessionRole(current);
        var scope = await CurrentBranchScopeAsync();
        var result = await _calendar.ApproveEventAsync(id, role, scope.IsGlobal ? null : scope.BranchIds.ToArray());
        return result is null ? NotFound(new { message = "تأیید نامعتبر بود." }) : Ok(result);
    }

    /// <summary>رد پیشنهاد (فقط admin/manager و مدیران شعبه در دامنۀ خود).</summary>
    [HttpPost("events/{id:int}/reject")]
    public async Task<IActionResult> RejectEvent(int id)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);

        var role = SessionRole(current);
        var scope = await CurrentBranchScopeAsync();
        var result = await _calendar.RejectEventAsync(id, role, scope.IsGlobal ? null : scope.BranchIds.ToArray());
        return result is null ? NotFound(new { message = "رد کردن نامعتبر بود." }) : Ok(result);
    }
}