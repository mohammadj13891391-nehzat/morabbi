using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

/// <summary>
/// ورود یکپارچه (SSO) با مدل BFF: فرانت فقط به همین endpointها می‌رود و
/// توکن otuh2 هرگز به مرورگر نمی‌رسد؛ خروجی، توکن محلی مورابی است.
/// تا وقتی Otuh2Bff:* پیکربندی نشود، همهٔ endpointها 503 فارسی می‌دهند و
/// ورود محلی (api/auth/local) تنها مسیر باقی می‌ماند.
/// </summary>
[ApiController]
[Route("api/auth")]
[AllowAnonymous]
public class Otuh2AuthController : ControllerBase
{
    private readonly Otuh2BffService _bff;
    private readonly IMorabbiUserService _userService;
    private readonly ILogger<Otuh2AuthController> _logger;

    public Otuh2AuthController(
        Otuh2BffService bff,
        IMorabbiUserService userService,
        ILogger<Otuh2AuthController> logger)
    {
        _bff = bff;
        _userService = userService;
        _logger = logger;
    }

    /// <summary>آغاز flow: ذخیرهٔ state در کوکی HttpOnly و ریدایرکت به otuh2.</summary>
    [HttpGet("login")]
    public IActionResult Login([FromQuery] string? returnTo)
    {
        if (!_bff.IsEnabled)
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable,
                new { message = "ورود یکپارچه (SSO) روی این سرور پیکربندی نشده است." });
        }

        var state = Otuh2BffService.CreateState();
        _bff.WriteStateCookie(HttpContext, state, SanitizeReturnTo(returnTo));
        return Redirect(_bff.BuildLoginUiUrl(Request, state, SanitizeReturnTo(returnTo)));
    }

    /// <summary>بازگشت otuh2: بررسی state، مبادلهٔ کد، صدور توکن محلی، ریدایرکت به فرانت.</summary>
    [HttpGet("otuh2/callback")]
    public async Task<IActionResult> Callback(
        [FromQuery] string? code, [FromQuery(Name = "access_token")] string? accessToken,
        [FromQuery] string? state, CancellationToken cancellationToken)
    {
        if (!_bff.IsEnabled)
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable,
                new { message = "ورود یکپارچه (SSO) روی این سرور پیکربندی نشده است." });
        }

        var saved = _bff.ReadAndClearStateCookie(HttpContext);
        if (saved is null || !Otuh2BffService.StateMatches(saved.State, state))
        {
            return Fail("نشست ورود نامعتبر یا منقضی شده است. دوباره تلاش کنید.");
        }
        OidcUserProfile? profile;
        string? exchangeError;
        if (!string.IsNullOrEmpty(accessToken))
        {
            // login UI handed back a token instead of a code
            (profile, exchangeError) = await _bff.FetchUserInfoAsync(accessToken, cancellationToken);
        }
        else if (!string.IsNullOrEmpty(code))
        {
            (profile, exchangeError) = await _bff.ExchangeCodeAsync(code, Request, cancellationToken);
        }
        else
        {
            return Fail("سرویس احراز هویت کدی بازنگرداند؛ ورود ناموفق بود.");
        }
        if (profile is null)
        {
            return Fail(exchangeError ?? "تبادل کد با سرویس احراز هویت ناموفق بود.");
        }

        LocalLoginResponse result;
        try
        {
            result = await _userService.OidcLoginAsync(profile);
        }
        catch (InvalidOperationException ex)
        {
            // حساب مسدود/در انتظار تأیید است — پیام کسب‌وکاری مستقیم به کاربر نشان داده می‌شود.
            return Fail(ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "خطا در ساخت/یافتن کاربر پس از ورود SSO (sub={Subject})", profile.Subject);
            return Fail("خطای داخلی در همگام‌سازی حساب. لطفاً با مدیر سامانه تماس بگیرید.");
        }

        var separator = _bff.FrontendCallbackUrl.Contains('?') ? '&' : '?';
        // Prefer the OAuth2 access token (validated by userinfo) over the locally
        // minted JWT: the API accepts it via its OIDC authority configuration.
        var handoffToken = !string.IsNullOrEmpty(accessToken) ? accessToken : result.Token;
        var url = $"{_bff.FrontendCallbackUrl}{separator}token={Uri.EscapeDataString(handoffToken)}";
        if (saved.ReturnTo is not null)
        {
            url += $"&returnTo={Uri.EscapeDataString(saved.ReturnTo)}";
        }
        return Redirect(url);
    }

    /// <summary>
    /// خروج: کوکی state پاک می‌شود و اگر SSO فعال باشد به end-session otuh2 هدایت می‌شیم
    /// تا نشست SSO هم بسته شود (دفعهٔ بعد دوباره رمز نهضت پرسیده می‌شود).
    /// فرانت توکن محلی خودش را پاک می‌کند.
    /// </summary>
    [HttpGet("otuh2/logout")]
    public IActionResult Logout()
    {
        _bff.ReadAndClearStateCookie(HttpContext);
        return _bff.IsEnabled ? Redirect(_bff.BuildEndSessionUrl()) : NoContent();
    }

    /// <summary>اطلاعات flow برای فرانت (نمایش/عدم نمایش دکمهٔ SSO).</summary>
    [HttpGet("sso-status")]
    public IActionResult SsoStatus() => Ok(new
    {
        enabled = _bff.IsEnabled,
        loginUrl = _bff.IsEnabled ? "api/auth/login" : null
    });

    private IActionResult Fail(string message) =>
        Redirect($"{_bff.FrontendLoginUrl}{(_bff.FrontendLoginUrl.Contains('?') ? '&' : '?')}error={Uri.EscapeDataString(message)}");

    /// <summary>فقط مسیر نسبی داخلی مجاز است (جلوگیری از open redirect).</summary>
    private static string? SanitizeReturnTo(string? returnTo) =>
        !string.IsNullOrWhiteSpace(returnTo) && returnTo.StartsWith('/') && !returnTo.StartsWith("//")
            ? returnTo
            : null;
}
