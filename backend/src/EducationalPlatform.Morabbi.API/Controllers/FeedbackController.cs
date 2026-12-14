using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

/// <summary>
/// بازخورد کاربران: ثبت و پیگیری شخصی، رأی‌گیری «من هم این را می‌خواهم»،
/// صف تریاژ مدیر و گزارش آماری.
/// </summary>
[ApiController]
[Route("api/feedback")]
public class FeedbackController : MorabbiControllerBase
{
    private const string Managers = "admin,manager";

    private readonly IFeedbackService _feedback;

    public FeedbackController(IMorabbiUserService userService, IFeedbackService feedback)
        : base(userService)
    {
        _feedback = feedback;
    }

    /// <summary>ثبت بازخورد؛ در صفحهٔ ورود بدون احراز هویت هم پذیرفته می‌شود.</summary>
    [AllowAnonymous]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateFeedbackRequest request)
    {
        var current = await GetCurrentUserAsync();
        try
        {
            return Ok(await _feedback.CreateAsync(current?.Id, request));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>بازخوردهای خودم + وضعیت رسیدگی و یادداشت مدیر.</summary>
    [HttpGet("mine")]
    public async Task<IActionResult> Mine()
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        return Ok(await _feedback.GetMineAsync(current.Id));
    }

    /// <summary>بازخوردهای در جریان برای رأی دادن (بدون نمایش هویت فرستنده).</summary>
    [HttpGet("community")]
    public async Task<IActionResult> Community()
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        return Ok(await _feedback.GetCommunityAsync(current.Id));
    }

    /// <summary>رأی دادن / پس گرفتن رأی.</summary>
    [HttpPost("{id:int}/vote")]
    public async Task<IActionResult> Vote(int id)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        try
        {
            return Ok(await _feedback.ToggleVoteAsync(id, current.Id));
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>صف تریاژ مدیر با فیلتر و شمارنده.</summary>
    [HttpGet]
    [Authorize(Roles = Managers)]
    public async Task<IActionResult> List(
        [FromQuery] string? status,
        [FromQuery] string? category,
        [FromQuery] string? search,
        [FromQuery] string? sort = "newest",
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25)
    {
        var current = await GetCurrentUserAsync();
        return Ok(await _feedback.ListAsync(
            new FeedbackListQuery(status, category, search, sort, page, pageSize),
            current?.Id ?? 0));
    }

    [HttpGet("stats")]
    [Authorize(Roles = Managers)]
    public async Task<IActionResult> Stats()
    {
        return Ok(await _feedback.StatsAsync());
    }

    /// <summary>خلاصهٔ هفتگی (۷ روز اخیر) برای کارت مدیر.</summary>
    [HttpGet("digest")]
    [Authorize(Roles = Managers)]
    public async Task<IActionResult> Digest()
    {
        return Ok(await _feedback.DigestAsync());
    }

    /// <summary>ارسال دستی خلاصهٔ هفتگی به مدیران/مسئولین.</summary>
    [HttpPost("digest/send")]
    [Authorize(Roles = Managers)]
    public async Task<IActionResult> SendDigest()
    {
        return Ok(await _feedback.SendDigestAsync());
    }

    /// <summary>تریج: تغییر وضعیت/اولویت/یادداشت مدیر (حلقۀ بستن اعلان می‌فرستد).</summary>
    [HttpPatch("{id:int}")]
    [Authorize(Roles = Managers)]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateFeedbackRequest request)
    {
        var current = await GetCurrentUserAsync();
        try
        {
            return Ok(await _feedback.UpdateAsync(id, request, current?.Name ?? "system"));
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }
}
