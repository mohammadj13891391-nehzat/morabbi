using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Extensions;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Text.Json;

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
        var role = SessionRole(current);
        // مدیران شعبه: شعبه‌های خودشان (چندشعبگی). بقیه: همان رفتار پیشین.
        var branchIds = RoleNames.BranchAdmins.Contains(role)
            ? UserBranchScope.Resolve(current, role).Ids
            : (current.BranchId ?? CurrentBranchId) is { } bid ? new[] { bid } : null;
        var file = await _exportService.GetCsvAsync(type, current.Id, role, branchIds);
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

    [HttpPost("ocr-samples")]
    [Authorize(Roles = "admin,manager,branch_manager,branch_exec_manager,evaluator,coach")]
    [RequestSizeLimit(11 * 1024 * 1024)]
    public async Task<IActionResult> OcrSample(IFormFile? file, [FromForm] string? text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return BadRequest(new { message = "متن تصحیح‌شده الزامی است." });
        }
        if (file is null || file.Length == 0)
        {
            return BadRequest(new { message = "عکس نمونه الزامی است." });
        }
        if (file.Length > 10 * 1024 * 1024)
        {
            return BadRequest(new { message = "حداکثر حجم عکس ۱۰ مگابایت است." });
        }

        var dir = Path.Combine(Path.GetTempPath(), "morabbi-ocr-samples");
        Directory.CreateDirectory(dir);
        var filename = Guid.NewGuid().ToString("N") + ".jpg";
        await using (var fs = System.IO.File.Create(Path.Combine(dir, filename)))
        {
            await file.CopyToAsync(fs);
        }
        var manifest = Path.Combine(dir, "manifest.jsonl");
        var line = JsonSerializer.Serialize(new
        {
            image = filename,
            text,
            user = User.FindFirst("sub")?.Value,
            at = DateTime.UtcNow.ToString("o")
        });
        await System.IO.File.AppendAllTextAsync(manifest, line + Environment.NewLine);

        return Ok(new { id = filename });
    }

    /// <summary>دریافت نمونه‌های OCR (محافظت‌شده برای همان حوزهٔ آموزش) — فقط برای واجد شرایط.</summary>
    [HttpGet("ocr-samples")]
    [Authorize(Roles = "admin,manager")]
    public async Task<IActionResult> ListOcrSamples([FromQuery] int limit = 20)
    {
        var dir = Path.Combine(Path.GetTempPath(), "morabbi-ocr-samples");
        var manifest = Path.Combine(dir, "manifest.jsonl");
        if (!System.IO.File.Exists(manifest))
        {
            return Ok(Array.Empty<object>());
        }
        limit = Math.Clamp(limit, 1, 200);
        var all = await System.IO.File.ReadAllLinesAsync(manifest);
        var items = new List<object>();
        foreach (var l in all.Where(x => !string.IsNullOrWhiteSpace(x)).TakeLast(limit).Reverse())
        {
            try
            {
                using var doc = JsonDocument.Parse(l);
                items.Add(JsonSerializer.SerializeToElement(doc.RootElement));
            }
            catch (JsonException)
            {
            }
        }
        return Ok(items);
    }

    /// <summary>نسخۀ Word گزارش (docx قابل ویرایش) — بازخورد #55.</summary>
    [HttpGet("reports/{id:int}/docx")]
    public async Task<IActionResult> ReportDocx(int id)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        var report = await _reportService.FindByIdAsync(id);
        if (report is null) return NotFound(GenericErrorMessages.NotFound);
        if (!IsStaff && report.InstructorId != current.Id)
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        try
        {
            var file = await _exportService.GetReportWordAsync(id);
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
    [Authorize(Roles = "admin,manager,branch_manager,branch_exec_manager,brothers_skills_supervisor,sisters_skills_supervisor,quran_officer,quran_officer_brothers,quran_officer_sisters")]
    public async Task<IActionResult> MonthlyPdf([FromQuery] int year, [FromQuery] int month)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        // Empty-safe: مدیران شعبهٔ بی‌شعبه نباید گزارش سراسری بگیرند.
        var role = SessionRole(current);
        var branchIds = RoleNames.BranchAdmins.Contains(role)
            ? UserBranchScope.Resolve(current, role).Ids
            : (current.BranchId ?? CurrentBranchId) is { } bid ? new[] { bid } : null;
        if (branchIds is { Length: 0 }) return NoBranchScope();
        var file = await _exportService.GetMonthlyPdfAsync(year, month, branchIds, IsStaff);
        return File(file.Content, file.ContentType, file.FileName);
    }
}
