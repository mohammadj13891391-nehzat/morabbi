using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

[ApiController]
[Route("api/branches")]
public class BranchController : MorabbiControllerBase
{
    private readonly IBranchService _branchService;

    public BranchController(IMorabbiUserService userService, IBranchService branchService)
        : base(userService)
    {
        _branchService = branchService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        return Ok(await _branchService.GetAllAsync());
    }

    /// <summary>فهرست کوتاه شعب برای فرم ثبت‌نام (بدون ورود؛ فقط شناسه و نام).</summary>
    [HttpGet("public")]
    [AllowAnonymous]
    public async Task<IActionResult> GetPublicOptions()
    {
        var branches = await _branchService.GetAllAsync();
        return Ok(branches.Select(b => new { id = b.Id, name = b.Name }));
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(int id)
    {
        var branch = await _branchService.FindByIdAsync(id);
        if (branch is null)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        return Ok(branch);
    }

    [HttpPost]
    [Authorize(Roles = "admin,manager")]
    public async Task<IActionResult> Create([FromBody] CreateBranchRequest request)
    {
        try
        {
            return Ok(await _branchService.CreateAsync(request));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("{id}")]
    [Authorize(Roles = "admin,manager")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateBranchRequest request)
    {
        try
        {
            return Ok(await _branchService.UpdateAsync(id, request));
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

    [HttpDelete("{id}")]
    [Authorize(Roles = "admin,manager")]
    public async Task<IActionResult> Delete(int id)
    {
        try
        {
            await _branchService.DeleteAsync(id);
            return NoContent();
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
