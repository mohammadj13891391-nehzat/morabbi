using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.API.Controllers;

/// <summary>
/// دامنهٔ ارزیابی (قاعدهٔ حریم §۳-الف): ارزیاب ↔ شعبه‌های تحت ارزیابی.
/// با ثبتِ تخصیص، دامنهٔ ارزیاب همان شعبه‌هاست؛ استثنای «تجمیع در ضرورت» همین‌جا
/// با Reason شفاف ثبت می‌شود. فقط admin/manager.
/// </summary>
[ApiController]
[Route("api/evaluator-branches")]
[Authorize(Roles = RoleNames.AdminManager)]
public class EvaluatorBranchesController : ControllerBase
{
    private readonly AppDbContext _db;

    public EvaluatorBranchesController(AppDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] int? evaluatorId)
    {
        var q = _db.EvaluatorBranches.AsNoTracking();
        if (evaluatorId is int id) q = q.Where(x => x.EvaluatorId == id);
        var rows = await q.Select(x => new { x.Id, x.EvaluatorId, x.BranchId, x.Reason, x.Active, x.CreatedAt })
            .ToListAsync();
        return Ok(rows);
    }

    [HttpPost]
    public async Task<IActionResult> Add([FromBody] AddEvaluatorBranchRequest request)
    {
        if (request.EvaluatorId <= 0 || request.BranchId <= 0)
        {
            return BadRequest(new { message = "ارزیاب و شعبه باید معتبر باشند." });
        }
        var existing = await _db.EvaluatorBranches
            .FirstOrDefaultAsync(x => x.EvaluatorId == request.EvaluatorId && x.BranchId == request.BranchId);
        if (existing is not null)
        {
            // تکرار = همان ردیف فعال‌اش می‌کنیم (کلید یکتا جلوی ردیف دوم را می‌گیرد)
            existing.Active = true;
            if (!string.IsNullOrWhiteSpace(request.Reason)) existing.Reason = request.Reason;
            await _db.SaveChangesAsync();
            return Ok(existing);
        }
        var row = new EvaluatorBranch
        {
            EvaluatorId = request.EvaluatorId,
            BranchId = request.BranchId,
            Reason = request.Reason,
            Active = true
        };
        _db.EvaluatorBranches.Add(row);
        await _db.SaveChangesAsync();
        return Ok(row);
    }

    /// <summary>حذفِ کامل تخصیص (به‌جای غیرفعال‌سازی) — دامنه به حالت باز برمی‌گردد.</summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Remove(int id)
    {
        var row = await _db.EvaluatorBranches.FindAsync(id);
        if (row is null) return NotFound();
        _db.EvaluatorBranches.Remove(row);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}

public record AddEvaluatorBranchRequest(int EvaluatorId, int BranchId, string? Reason);
