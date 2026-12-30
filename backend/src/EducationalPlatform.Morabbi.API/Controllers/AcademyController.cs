using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

/// <summary>
/// آکادمی مربی: دورۀ «طرح‌درس و گزارش‌نویسی». تمرین = رکورد واقعی مربی؛
/// مربی تمرین را متصل می‌کند، ارزیاب قبول/رد می‌کند، مدیر مدرک صادر می‌کند.
/// </summary>
[ApiController]
[Route("api")]
public class AcademyController : MorabbiControllerBase
{
    private const string ManageRoles = "admin,manager,branch_manager,branch_exec_manager";
    // «خط تربیتی» (هم‌قرارداد RolePermissions.Evaluators): ارزیاب + مسئول آموزش + ستاد.
    private const string ReviewRoles = "evaluator,manager,admin";

    private readonly IAcademyService _academy;

    public AcademyController(IMorabbiUserService userService, IAcademyService academy)
        : base(userService)
    {
        _academy = academy;
    }

    // ===== مربی =====

    [HttpGet("academy/courses")]
    public async Task<IActionResult> Courses()
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        return Ok(await _academy.GetCoursesAsync(current));
    }

    [HttpGet("academy/courses/{id:int}")]
    public async Task<IActionResult> Course(int id)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        try
        {
            return Ok(await _academy.GetCourseAsync(id, current));
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }

    [HttpGet("academy/me")]
    public async Task<IActionResult> Me()
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        return Ok(await _academy.GetMyAcademyAsync(current.Id));
    }

    [HttpPost("academy/lessons/{lessonId:int}/submit")]
    public async Task<IActionResult> Submit(int lessonId, [FromBody] SubmitExerciseRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        try
        {
            var submission = await _academy.SubmitAsync(current.Id, lessonId, request);
            return Ok(new { submission, message = "تمرین به این هفته متصل شد و در صف بررسی است." });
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

    // ===== ارزیاب =====

    [HttpGet("academy/manage/submissions")]
    [Authorize(Roles = ReviewRoles)]
    public async Task<IActionResult> PendingSubmissions([FromQuery] int? branchId)
    {
        // «ج» — مدیران شعبه فقط شعبه‌های خودشان را می‌بینند (چندشعبگی)؛ کادر سراسری فیلتر اختیاری
        var branchIds = await EffectiveBranchIdsAsync(branchId);
        if (branchIds is { Length: 0 }) return NoBranchScope();
        return Ok(await _academy.GetPendingSubmissionsAsync(branchIds));
    }

    [HttpPost("academy/submissions/{id:int}/review")]
    [Authorize(Roles = ReviewRoles)]
    public async Task<IActionResult> Review(int id, [FromBody] ReviewSubmissionRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        try
        {
            var submission = await _academy.ReviewAsync(current.Id, id, request);
            return Ok(new { submission, message = submission.Status == "passed" ? "تمرین قبول شد." : "تمرین برای اصلاح بازگشت." });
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

    // ===== مدیر / مسئول شعبه =====

    [HttpGet("academy/manage/enrollments")]
    [Authorize(Roles = RoleNames.StaffRoles)]
    public async Task<IActionResult> Enrollments([FromQuery] int? branchId, [FromQuery] int? courseId, [FromQuery] string? status)
    {
        // «ج» — مدیران شعبه فقط شعبه‌های خودشان را می‌بینند (چندشعبگی)؛ کادر سراسری فیلتر اختیاری
        var branchIds = await EffectiveBranchIdsAsync(branchId);
        if (branchIds is { Length: 0 }) return NoBranchScope();
        return Ok(await _academy.GetEnrollmentsAsync(branchIds, courseId, status));
    }

    [HttpPost("academy/courses")]
    [Authorize(Roles = ManageRoles)]
    public async Task<IActionResult> CreateCourse([FromBody] CreateCourseRequest request)
    {
        try
        {
            var course = await _academy.CreateCourseAsync(request);
            return Ok(new { course });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("academy/courses/{id:int}")]
    [Authorize(Roles = ManageRoles)]
    public async Task<IActionResult> UpdateCourse(int id, [FromBody] UpdateCourseRequest request)
    {
        try
        {
            var course = await _academy.UpdateCourseAsync(id, request);
            return Ok(new { course });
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

    [HttpPost("academy/courses/{id:int}/lessons")]
    [Authorize(Roles = ManageRoles)]
    public async Task<IActionResult> AddLesson(int id, [FromBody] CreateLessonRequest request)
    {
        try
        {
            var lesson = await _academy.AddLessonAsync(id, request);
            return Ok(new { lesson });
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

    [HttpPost("academy/enroll")]
    [Authorize(Roles = ManageRoles)]
    public async Task<IActionResult> Enroll([FromBody] EnrollRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        try
        {
            var created = await _academy.EnrollAsync(current.Id, request);
            var skipped = request.UserIds.Distinct().Count() - created.Count;
            var message = created.Count > 0
                ? $"{created.Count} نفر ثبت‌نام شدند" + (skipped > 0 ? $" ({skipped} نفر تکراری رد شدند)." : ".")
                : "همۀ این کاربران قبلاً در این دوره ثبت‌نام دارند.";
            return Ok(new { created, message });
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

    [HttpPost("academy/enrollments/{id:int}/certify")]
    [Authorize(Roles = ManageRoles)]
    public async Task<IActionResult> Certify(int id)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        try
        {
            var cert = await _academy.CertifyAsync(current.Id, id);
            return Ok(new { certification = cert, message = "مدرک صادر شد." });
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

    [HttpPatch("academy/users/{id:int}/level")]
    [Authorize(Roles = ManageRoles)]
    public async Task<IActionResult> SetLevel(int id, [FromBody] SetCoachLevelRequest request)
    {
        try
        {
            var user = await _academy.SetCoachLevelAsync(id, request.Level);
            return Ok(new { user.Id, user.Name, user.CoachLevel });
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
