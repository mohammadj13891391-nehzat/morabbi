using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

/// <summary>
/// فاز ۳ — یکپارچه‌سازی با nehzat-plus: گزارش‌های خواندنی برای سیستم مرکزی.
/// احراز با هدر X-Internal-Key (همان الگوی InternalNotificationController در nehzat-plus؛
/// کلید در تنظیمات NehzatHub:Key). کلید نامعتبر => 404 (بدون افشای وجود endpoint).
/// </summary>
[ApiController]
[Route("api/internal/morabbi")]
[AllowAnonymous]
public class InternalMorabbiController : ControllerBase
{
    private readonly IConfiguration _config;
    private readonly IDashboardService _dashboard;
    private readonly IPolicyService _policyService;

    public InternalMorabbiController(IConfiguration config, IDashboardService dashboard, IPolicyService policyService)
    {
        _config = config;
        _dashboard = dashboard;
        _policyService = policyService;
    }

    private IActionResult? RejectIfUnauthorized()
    {
        var expectedKey = _config["NehzatHub:Key"];
        if (string.IsNullOrWhiteSpace(expectedKey) ||
            !Request.Headers.TryGetValue("X-Internal-Key", out var provided) ||
            !string.Equals(provided.ToString(), expectedKey, StringComparison.Ordinal))
        {
            return NotFound();
        }
        return null;
    }

    /// <summary>خلاصه یکپارچه سازمان: شاخص‌های استراتژیک + وضعیت اجرای سیاست‌ها.</summary>
    [HttpGet("summary")]
    public async Task<IActionResult> Summary()
    {
        if (RejectIfUnauthorized() is { } denied)
        {
            return denied;
        }

        var overview = await _dashboard.GetStrategicOverviewAsync();
        var policies = await _policyService.GetListAsync("active", "admin", null);

        return Ok(new
        {
            source = "morabbi",
            generatedAtUtc = DateTime.UtcNow,
            strategic = overview,
            activePolicies = policies
        });
    }
}
