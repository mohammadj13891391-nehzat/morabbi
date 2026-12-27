using EducationalPlatform.Morabbi.Application.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

/// <summary>
/// ماتریس رسمی نقش‌ها و دسترسی‌ها — منبع صفحهٔ «راهنمای نقش‌ها» و انتخاب‌گر نقش در هدر.
/// </summary>
[ApiController]
[Route("api/roles")]
public class RolesController : ControllerBase
{
    /// <summary>
    /// ماتریس دسترسی (نقش × توانایی) + توانایی‌های کاربر فعلی.
    /// </summary>
    [HttpGet("matrix")]
    [Authorize]
    public IActionResult Matrix()
    {
        var myRoles = User.FindAll("role").Select(c => c.Value)
            .Where(r => !string.IsNullOrWhiteSpace(r)).Distinct().ToArray();
        var mine = RolePermissions.For(myRoles).Select(c => c.Key).ToArray();

        return Ok(new
        {
            roles = RolePermissions.Columns.Select(c => new
            {
                value = c.Value,
                label = c.Label,
                needsBranch = c.NeedsBranch,
                scope = c.Scope
            }),
            capabilities = RolePermissions.Capabilities.Select(c => new
            {
                key = c.Key,
                label = c.Label,
                description = c.Description,
                roles = c.Roles
            }),
            myRoles = myRoles,
            mine
        });
    }
}
