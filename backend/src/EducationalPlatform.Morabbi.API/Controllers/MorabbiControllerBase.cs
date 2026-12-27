using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

[ApiController]
[Authorize]
public abstract class MorabbiControllerBase : ControllerBase
{
    protected readonly IMorabbiUserService _userService;

    protected MorabbiControllerBase(IMorabbiUserService userService)
    {
        _userService = userService;
    }

    protected async Task<MorabbiUser?> GetCurrentUserAsync()
    {
        var sub = User.FindFirst("sub")?.Value;
        if (string.IsNullOrEmpty(sub)) return null;
        return await _userService.FindByPhoneAsync(sub)
            ?? await _userService.FindByOidcSubjectAsync(sub)
            ?? await _userService.FindByNationalIdAsync(sub);
    }

    protected string CurrentRole => User.FindFirst("role")?.Value ?? string.Empty;

    protected bool IsStaff => CurrentRole is "admin" or "manager" or "branch_manager" or "evaluator"
        or "brothers_skills_supervisor" or "sisters_skills_supervisor";

    // نقش‌های مجاز به تغییر وضعیت تأیید/ارزیابی (همان canEvaluate در فرانت و Roles مسیر return)
    protected bool CanEvaluate => CurrentRole is "evaluator" or "branch_manager" or "manager" or "admin";

    // «ب» — جلوگیری از خودتأییدی مربی: غیرارزیاب فقط می‌تواند وضعیت را DRAFT/SUBMITTED بگذارد
    // یا بدون تغییر (no-op) بفرستد؛ تغییر به APPROVED/UNDER_REVIEW/RETURNED مجاز نیست.
    // تأیید نهایی فقط از مسیر EvaluationService (کنترلر ارزیابی با نقش ارزیاب) انجام می‌شود.
    protected bool CanSetStatus(string? requestedStatus, string? currentStatus)
    {
        if (CanEvaluate) return true;
        if (string.IsNullOrWhiteSpace(requestedStatus)) return true; // بدون تغییر
        var next = requestedStatus.Trim().ToUpperInvariant();
        var current = currentStatus?.Trim().ToUpperInvariant();
        if (next == current) return true; // فرانت وضعیت فعلی را هم در payload می‌فرستد
        return next is "DRAFT" or "SUBMITTED";
    }

    protected int? CurrentBranchId
    {
        get
        {
            var fromClaim = User.FindFirst("branchId")?.Value;
            if (int.TryParse(fromClaim, out var branchId)) return branchId;
            return null;
        }
    }
}
