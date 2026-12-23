using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

[ApiController]
[Route("api")]
public class RecognitionController : MorabbiControllerBase
{
    private readonly IRecognitionService _recognitionService;

    public RecognitionController(IMorabbiUserService userService, IRecognitionService recognitionService)
        : base(userService)
    {
        _recognitionService = recognitionService;
    }

    [HttpGet("recognition/board")]
    public async Task<IActionResult> Board([FromQuery] int? branchId)
    {
        // «ج» — فیلتر شعبه فقط برای staff؛ مربی نمی‌تواند شعبهٔ دلخواه بخواند
        if (branchId.HasValue && !IsStaff)
        {
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        }
        return Ok(await _recognitionService.GetBoardAsync(branchId));
    }

    [HttpGet("recognition")]
    public async Task<IActionResult> GetAll([FromQuery] int? userId)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        // «ج» — غیرstaff فقط می‌تواند رکوردهای خودش را بخواند
        if (!IsStaff)
        {
            userId = current.Id;
        }
        return Ok(await _recognitionService.GetRecognitionsAsync(userId));
    }

    [HttpPost("recognition")]
    [Authorize(Roles = "evaluator,branch_manager,branch_exec_manager,manager,admin")]
    public async Task<IActionResult> Award([FromBody] AwardRecognitionRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        try
        {
            var recognition = await _recognitionService.AwardAsync(current.Id, request);
            return Ok(new { recognition });
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }

    [HttpGet("points")]
    public async Task<IActionResult> Points([FromQuery] int? userId)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        if (userId is null) userId = current.Id;
        // «ج» — غیرstaff فقط امتیازات خودش را می‌بیند
        if (!IsStaff && userId != current.Id)
        {
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        }
        return Ok(await _recognitionService.GetPointTransactionsAsync(userId.Value));
    }
}
