using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Authentication.JwtBearer;

namespace EducationalPlatform.Morabbi.API.Middleware;

public class MorabbiSyncMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<MorabbiSyncMiddleware> _logger;

    public MorabbiSyncMiddleware(RequestDelegate next, ILogger<MorabbiSyncMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context, IServiceProvider services)
    {
        if (context.User.Identity?.IsAuthenticated == true)
        {
            var sub = context.User.FindFirst("sub")?.Value;
            if (!string.IsNullOrEmpty(sub))
            {
                var scope = services.CreateScope();
                try
                {
                    var userService = scope.ServiceProvider.GetRequiredService<IMorabbiUserService>();
                    var user = await userService.FindByPhoneAsync(sub)
                        ?? await userService.FindByOidcSubjectAsync(sub)
                        ?? await userService.FindByNationalIdAsync(sub);

                    if (user is null)
                    {
                        var role = context.User.FindAll("role").FirstOrDefault()?.Value ?? "coach";
                        user = await userService.CreateFromOidcAsync(sub, role);
                        _logger.LogInformation("👤 کاربر جدید از OAUTH2 ایجاد شد: {Subject}", sub);
                    }

                    // همگام‌سازی یک‌طرفه فقط برای توکن‌های تک‌نقشیِ کاربران نهضت‌پلاس (OTUH2).
                    // توکن خودمان چند claim نقش دارد و از روی دیتابیس ساخته می‌شود؛ نوشتن
                    // مجدد آن باعث می‌شد تغییر نقشِ مدیر (یا نقش دوم) در دیتابیس پاک شود.
                    var tokenRoles = context.User.FindAll("role").Select(c => c.Value)
                        .Where(r => !string.IsNullOrWhiteSpace(r)).Distinct().ToList();
                    if (tokenRoles.Count == 1 && user.OidcSubject is not null
                        && RoleNames.IsKnown(tokenRoles[0]) && user.Role != tokenRoles[0])
                    {
                        await userService.UpdateRoleFromClaimsAsync(user.Id, tokenRoles[0]);
                    }

                    context.Items["MorabbiUserId"] = user.Id;
                }
                catch (Exception ex)
                {
                    _logger.LogWarning("⚠️ خطا در همگام‌سازی کاربر: {Message}", ex.Message);
                }
                finally
                {
                    scope.Dispose();
                }
            }
        }

        await _next(context);
    }
}
