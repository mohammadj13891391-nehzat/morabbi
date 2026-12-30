using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Extensions;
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

    /// <summary>همۀ نقش‌های توکن (نقش اصلی + نقش دوم تأییدشده). JWT می‌تواند چند claim «role» داشته باشد.</summary>
    protected string[] CurrentRoles => User.FindAll("role").Select(c => c.Value)
        .Where(r => !string.IsNullOrWhiteSpace(r)).Distinct().ToArray();

    /// <summary>نقش مؤثر = بالاترین دسترسی؛ برای لاگ، فیلتر و رفتارهای تک‌نقشی.</summary>
    protected string CurrentRole
    {
        get
        {
            var roles = CurrentRoles;
            if (roles.Length == 0) return string.Empty;
            if (roles.Length == 1) return roles[0];
            return RoleNames.Highest(CurrentRoles);
        }
    }

    /// <summary>آیا کاربر حداقل یکی از نقش‌های خواسته‌شده را دارد (چندنقشی‌آگاه).</summary>
    protected bool HasRole(params string[] roles) => roles.Any(r => CurrentRoles.Contains(r));

    protected bool IsStaff => HasRole(RoleNames.Staff);

    // نقش‌های مجاز به تغییر وضعیت گزارش/طرح درس («خط اداری»: مالکیت شعبه + ستاد).
    // ارزیاب این خط را ندارد — دو رئیسی با «خط تربیتی» (RolePermissions.Evaluators) جدا شد.
    protected bool CanReview => HasRole(RoleNames.BranchManager, RoleNames.BranchExecManager,
        RoleNames.Manager, RoleNames.Admin);

    // «ب» — جلوگیری از خودتأییدی مربی: غیرارزیاب فقط می‌تواند وضعیت را DRAFT/SUBMITTED بگذارد
    // یا بدون تغییر (no-op) بفرستد؛ تغییر به APPROVED/UNDER_REVIEW/RETURNED مجاز نیست.
    // تأیید نهایی فقط از مسیر EvaluationService (کنترلر ارزیابی با نقش ارزیاب) انجام می‌شود.
    protected bool CanSetStatus(string? requestedStatus, string? currentStatus)
    {
        if (CanReview) return true;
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

    /// <summary>
    /// دامنۀ شعبه‌ای مؤثرِ کاربر جاری — ورودیِ واحدِ همهٔ فیلترهای شعبه‌ای.
    /// نقش‌های سراسری (مدیر کل/مدیر/مسئول قرآن) = سراسری (null)؛
    /// مدیران شعبه = یک یا چند شعبهٔ خودشان؛ بی‌شعبه = خالی («هیچ»).
    /// </summary>
    protected async Task<BranchScope> CurrentBranchScopeAsync()
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return BranchScope.None;
        return UserBranchScope.Resolve(current, SessionRole(current));
    }

    /// <summary>
    /// نشست تک‌نقشی (سوییچ نقش). در این حالت توکن فقط یک claim «role» دارد، پس
    /// گاردها و فیلترهای سرویس باید همان نقش را مبنا بگیرند — محدودیت واقعی، نه ظاهری.
    /// </summary>
    protected bool IsScopedSession => User.HasClaim("scoped", "1");

    /// <summary>
    /// نقشِ مبنا برای دامنهٔ دسترسی: در نشست سوییچ‌شده همان نقشِ انتخابی؛
    /// در نشست کامل، بالاترین نقشِ دیتابیس (توکن ممکن است کهنه باشد).
    /// </summary>
    protected string SessionRole(MorabbiUser current) => IsScopedSession ? CurrentRole : current.EffectiveRole();

    /// <summary>شعبۀ ناممکن — «هیچ ردیفی» (مسئول شعبۀ بی‌شعبه).</summary>
    protected const int NoBranch = AccessScope.NoBranch;

    /// <summary>
    /// مؤثر branchIds برای فیلترهای شعبه‌ای: کادر سراسری (admin/manager) فقط فیلترِ
    /// اختیاری <c>branchFilter</c> را می‌بیند (null = سراسری)؛ سایر نقش‌ها از
    /// resolver متمرکز (مدیران شعبه چندشعبه، بی‌شعبه = «هیچ»).
    /// بازنگرد: null = سراسری، خالی = هیچ، وگرنه فهرست شعبه‌ها.
    /// </summary>
    protected async Task<int[]?> EffectiveBranchIdsAsync(int? branchFilter = null)
    {
        if (HasRole(RoleNames.Admin, RoleNames.Manager))
            return branchFilter is { } b ? new[] { b } : null;
        var current = await GetCurrentUserAsync();
        if (current is null) return null;
        var scope = UserBranchScope.Resolve(current, SessionRole(current));
        if (scope.IsNone) return Array.Empty<int>();
        return scope.IsGlobal ? null : scope.BranchIds.ToArray();
    }

    /// <summary>پیام راهنما وقتی دامنهٔ کاربر «هیچ» است.</summary>
    protected IActionResult NoBranchScope() => StatusCode(StatusCodes.Status403Forbidden, new
    {
        message = "شعبۀ شما در سامانه ثبت نشده است؛ تا تعیین شعبه از سوی مدیر، داده‌ای نمایش داده نمی‌شود."
    });
}
