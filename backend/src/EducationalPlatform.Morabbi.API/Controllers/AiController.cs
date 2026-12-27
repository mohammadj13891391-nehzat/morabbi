using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Extensions;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

[ApiController]
[Route("api/ai")]
public class AiController : MorabbiControllerBase
{
    private readonly IAiService _aiService;

    public AiController(IMorabbiUserService userService, IAiService aiService)
        : base(userService)
    {
        _aiService = aiService;
    }

    [HttpGet("status")]
    public IActionResult Status()
    {
        return Ok(new { configured = _aiService.IsConfigured });
    }

    [HttpPost("assistant")]
    public async Task<IActionResult> Assistant([FromBody] AiAssistantRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        if (string.IsNullOrWhiteSpace(request.Message))
        {
            return BadRequest(new { message = "پیام الزامی است." });
        }
        try
        {
            return Ok(await _aiService.AssistantAsync(current.Id, current.Name, SessionRole(current), request));
        }
        catch (InvalidOperationException ex)
        {
            return StatusCode(503, new { message = ex.Message });
        }
        catch (HttpRequestException ex)
        {
            return StatusCode(502, new { message = ex.Message });
        }
    }

    [HttpPost("evaluate")]
    [Authorize(Roles = "evaluator,branch_manager,branch_exec_manager,manager,admin")]
    public async Task<IActionResult> Evaluate([FromBody] AiEvaluateRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.TargetType) || request.TargetId <= 0)
        {
            return BadRequest(new { message = "نوع و شناسه هدف الزامی است." });
        }
        try
        {
            return Ok(await _aiService.EvaluateAsync(request.TargetType, request.TargetId));
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        catch (InvalidOperationException ex)
        {
            return StatusCode(503, new { message = ex.Message });
        }
        catch (HttpRequestException ex)
        {
            return StatusCode(502, new { message = ex.Message });
        }
    }

    [HttpPost("lesson-plan")]
    public async Task<IActionResult> LessonPlan([FromBody] AiLessonPlanRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        if (string.IsNullOrWhiteSpace(request.Subject))
        {
            return BadRequest(new { message = "موضوع الزامی است." });
        }
        try
        {
            return Ok(await _aiService.GenerateLessonPlanAsync(current.Id, request));
        }
        catch (InvalidOperationException ex)
        {
            return StatusCode(503, new { message = ex.Message });
        }
        catch (HttpRequestException ex)
        {
            return StatusCode(502, new { message = ex.Message });
        }
    }

    [HttpPost("transcribe")]
    [RequestSizeLimit(26 * 1024 * 1024)]
    public async Task<IActionResult> Transcribe(IFormFile file)
    {
        if (file is null || file.Length == 0)
        {
            return BadRequest(new { message = "فایل صوتی ارسال نشد." });
        }
        if (file.Length > 25 * 1024 * 1024)
        {
            return BadRequest(new { message = "حداکثر اندازه فایل ۲۵ مگابایت است." });
        }
        using var ms = new MemoryStream();
        await file.CopyToAsync(ms);
        try
        {
            var result = await _aiService.TranscribeAsync(ms.ToArray(), file.FileName, file.ContentType ?? "audio/webm");
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return StatusCode(503, new { message = ex.Message });
        }
        catch (HttpRequestException ex)
        {
            return StatusCode(502, new { message = ex.Message });
        }
    }

    [HttpPost("ocr")]
    [RequestSizeLimit(11 * 1024 * 1024)]
    public async Task<IActionResult> Ocr(IFormFile file)
    {
        if (file is null || file.Length == 0)
        {
            return BadRequest(new { message = "فایل تصویری ارسال نشد." });
        }
        if (file.Length > 10 * 1024 * 1024)
        {
            return BadRequest(new { message = "حداکثر اندازه تصویر ۱۰ مگابایت است." });
        }
        using var ms = new MemoryStream();
        await file.CopyToAsync(ms);
        try
        {
            var result = await _aiService.OcrAsync(ms.ToArray(), file.FileName, file.ContentType ?? "image/jpeg");
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return StatusCode(503, new { message = ex.Message });
        }
        catch (HttpRequestException ex)
        {
            return StatusCode(502, new { message = ex.Message });
        }
    }
}
