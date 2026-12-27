using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : MorabbiControllerBase
{
    private readonly IConfiguration _configuration;

    public AuthController(IMorabbiUserService userService, IConfiguration configuration) : base(userService)
    {
        _configuration = configuration;
    }

    private string Authority =>
        (_configuration["Otuh2Bff:Authority"] ?? _configuration["Oidc:Authority"] ?? "https://api.nehzat128.ir/oauth").TrimEnd('/');

    [HttpGet("sso-status")]
    [AllowAnonymous]
    public IActionResult SsoStatus() => Ok(new { enabled = true });

    /// <summary>Starts the SSO login: sends the browser to the OAuth login UI and back to the SPA callback.</summary>
    [HttpGet("login")]
    [AllowAnonymous]
    public IActionResult SsoLogin([FromQuery] string? returnTo)
    {
        var callback = _configuration["Otuh2Bff:RedirectUri"] ?? "https://api.nehzat128.ir/morabi/api/auth/otuh2/callback";
        if (!string.IsNullOrEmpty(returnTo))
            callback += (callback.Contains('?') ? "&" : "?") + "returnTo=" + Uri.EscapeDataString(returnTo);
        return Redirect($"{Authority}/auth/login?returnUrl={Uri.EscapeDataString(callback)}");
    }

    /// <summary>Receives the OAuth login result and hands the token to the SPA callback route.</summary>
    [HttpGet("otuh2/callback")]
    [AllowAnonymous]
    public IActionResult SsoCallback([FromQuery(Name = "access_token")] string? accessToken, [FromQuery] string? returnTo, [FromQuery] string? id_token)
    {
        var frontendCallback = _configuration["Otuh2Bff:FrontendCallbackUrl"] ?? "https://morabbi.nehzat128.ir/#/auth/callback";
        var frontendLogin = _configuration["Otuh2Bff:FrontendLoginUrl"] ?? "https://morabbi.nehzat128.ir/#/login";
        if (string.IsNullOrEmpty(accessToken))
            return Redirect(frontendLogin);

        var target = frontendCallback + (frontendCallback.Contains('?') ? "&" : "?") + "token=" + Uri.EscapeDataString(accessToken);
        if (!string.IsNullOrEmpty(returnTo))
            target += "&returnTo=" + Uri.EscapeDataString(returnTo);
        return Redirect(target);
    }

    [HttpGet("otuh2/logout")]
    [AllowAnonymous]
    public IActionResult SsoLogout()
    {
        var frontendLogin = _configuration["Otuh2Bff:FrontendLoginUrl"] ?? "https://morabbi.nehzat128.ir/#/login";
        return Redirect($"{Authority}/connect/logout?post_logout_redirect_uri={Uri.EscapeDataString(frontendLogin)}");
    }

    [HttpPost("local")]
    [AllowAnonymous]
    public async Task<IActionResult> LocalLogin([FromBody] LocalLoginRequest request)
    {
        try
        {
            var result = await _userService.LocalLoginAsync(request.Phone, request.Password);
            if (result is null)
            {
                return Unauthorized(GenericErrorMessages.LoginFailed);
            }
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            // حساب غیرفعال/ردشده/در انتظار تأیید — پیام دقیق به کاربر نشان داده می‌شود (۴۰۳، نه ۴۰۱).
            return StatusCode(StatusCodes.Status403Forbidden, new { message = ex.Message });
        }
    }

    [HttpPost("register")]
    [AllowAnonymous]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request)
    {
        try
        {
            var user = await _userService.RegisterAsync(request);
            return Ok(new { message = "ثبت‌نام شما با موفقیت انجام شد و در انتظار تأیید مسئول است.", user });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var user = await GetCurrentUserAsync();
        if (user is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        return Ok(await _userService.FindByIdAsync(user.Id));
    }

    [HttpGet("pending-approvals")]
    [Authorize(Roles = "admin,manager,branch_manager,branch_exec_manager")]
    public async Task<IActionResult> PendingApprovals()
    {
        return Ok(await _userService.GetPendingApprovalsAsync());
    }

    [HttpPost("approve")]
    [Authorize(Roles = "admin,manager,branch_manager,branch_exec_manager")]
    public async Task<IActionResult> Approve([FromBody] ApproveUserRequest request)
    {
        var current = await GetCurrentUserAsync();
        try
        {
            var user = await _userService.ApproveUserAsync(request.UserId, request.Approved, current?.Name ?? "system");
            return Ok(user);
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }

    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        try
        {
            await _userService.ChangePasswordAsync(current.Id, request.OldPassword, request.NewPassword);
            return Ok(new { message = "رمز عبور با موفقیت تغییر کرد." });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// سوییچ نقش در همان نشست (بدون خروج). بدنه: {"role":"evaluator"} یا {"role":""} برای نشست کامل.
    /// پاسخ مثل پاسخ ورود است: توکن تازه (تک‌claimی) + اطلاعات کاربر.
    /// </summary>
    [HttpPost("switch-role")]
    public async Task<IActionResult> SwitchRole([FromBody] SwitchRoleRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        try
        {
            var result = await _userService.SwitchRoleAsync(
                current.Id, request.Role, current.Name, CurrentRole);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }

    /// <summary>درخواست نقش دوم از سوی خود کاربر (مدیر تأیید می‌کند).</summary>
    [HttpPost("second-role")]
    public async Task<IActionResult> RequestSecondRole([FromBody] RequestSecondRoleRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null)
        {
            return Unauthorized(GenericErrorMessages.Unauthorized);
        }
        try
        {
            var updated = await _userService.RequestSecondRoleAsync(current.Id, request);
            return Ok(new { message = "درخواست نقش ثبت شد و در انتظار تأیید مدیر است.", user = updated });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }

    /// <summary>تأیید یا رد نقش دوم (فقط مدیر).</summary>
    [HttpPost("second-role/review")]
    [Authorize(Roles = RoleNames.AdminManager)]
    public async Task<IActionResult> ReviewSecondRole([FromBody] ReviewSecondRoleRequest request)
    {
        var current = await GetCurrentUserAsync();
        try
        {
            var updated = await _userService.ReviewSecondRoleAsync(
                request.UserId, request.Approved, current?.Name ?? "system", request.Role);
            return Ok(updated);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }
}
