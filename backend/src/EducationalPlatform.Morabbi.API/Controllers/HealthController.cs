using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.API.Controllers;

[ApiController]
[Route("api/health")]
public class HealthController : ControllerBase
{
    private readonly AppDbContext _db;

    public HealthController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    [AllowAnonymous]
    public IActionResult Get()
    {
        return Ok(new { status = "ok", service = "morabbi", time = DateTime.UtcNow });
    }

    [HttpGet("ready")]
    [AllowAnonymous]
    public async Task<IActionResult> Ready()
    {
        try
        {
            await _db.Database.CanConnectAsync();
            return Ok(new { status = "ready", service = "morabbi", database = "ok", time = DateTime.UtcNow });
        }
        catch
        {
            return StatusCode(503, new { status = "not_ready", service = "morabbi", database = "unavailable", time = DateTime.UtcNow });
        }
    }
}
