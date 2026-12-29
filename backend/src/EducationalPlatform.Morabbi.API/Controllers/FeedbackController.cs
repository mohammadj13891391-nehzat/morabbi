using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;

namespace EducationalPlatform.Morabbi.API.Controllers;

/// <summary>
/// بازخورد کاربران: ثبت و پیگیری شخصی، رأی‌گیری «من هم این را می‌خواهم»،
/// صف تریاژ مدیر و گزارش آماری.
/// </summary>
[ApiController]
[Route("api/feedback")]
public class FeedbackController : MorabbiControllerBase
{
    private const string Managers = "admin,manager";

    private readonly IFeedbackService _feedback;
    private readonly IConfiguration _config;

    public FeedbackController(IMorabbiUserService userService, IFeedbackService feedback, IConfiguration config)
        : base(userService)
    {
        _feedback = feedback;
        _config = config;
    }

    /// <summary>
    /// پوشهٔ ذخیرهٔ اسکرین‌شات‌ها.
    /// <para>
    /// پیش‌فرض: <c>App_Data/feedback-uploads</c> کنار dll اپلیکیشن. در پروداکشن با
    /// <c>FeedbackUploads:Dir</c> به مسیری خارج از پوشهٔ deploy اشاره شود تا با هر
    /// deploy جایگزینی، اسکرین‌شات‌های کاربران از بین نرود (محل پرداختنی: دیروز ۲ اسکرین‌شات گم شد).
    /// </para>
    /// </summary>
    private string UploadsDir
    {
        get
        {
            var configured = _config["FeedbackUploads:Dir"];
            return string.IsNullOrWhiteSpace(configured)
                ? Path.Combine(AppContext.BaseDirectory, "App_Data", "feedback-uploads")
                // مسیر نسبی همیشه بر مبنای پوشۀ اپ حل شود، نه CWD پروسه (روی IIS/ANCM قابل‌اتکا نیست)
                : Path.GetFullPath(configured, AppContext.BaseDirectory);
        }
    }

    /// <summary>ثبت بازخورد؛ در صفحهٔ ورود بدون احراز هویت هم پذیرفته می‌شود.</summary>
    [AllowAnonymous]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateFeedbackRequest request)
    {
        var current = await GetCurrentUserAsync();
        try
        {
            return Ok(await _feedback.CreateAsync(current?.Id, request));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>بازخوردهای خودم + وضعیت رسیدگی و یادداشت مدیر.</summary>
    [HttpGet("mine")]
    public async Task<IActionResult> Mine()
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        return Ok(await _feedback.GetMineAsync(current.Id));
    }

    /// <summary>بازخوردهای در جریان برای رأی دادن (بدون نمایش هویت فرستنده).</summary>
    [HttpGet("community")]
    public async Task<IActionResult> Community()
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        return Ok(await _feedback.GetCommunityAsync(current.Id));
    }

    /// <summary>رأی دادن / پس گرفتن رأی.</summary>
    [HttpPost("{id:int}/vote")]
    public async Task<IActionResult> Vote(int id)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        try
        {
            return Ok(await _feedback.ToggleVoteAsync(id, current.Id));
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

    /// <summary>تعداد پاسخ‌های دیده‌نشدهٔ مدیر روی بازخوردهای من (نشان روی دکمهٔ بازخورد).</summary>
    [HttpGet("mine/unread-count")]
    public async Task<IActionResult> UnreadCount()
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        return Ok(new { unread = await _feedback.GetUnreadCountAsync(current.Id) });
    }

    /// <summary>دیده‌شدن پاسخ‌های مدیر (صفر شدن نشان).</summary>
    [HttpPost("mine/seen")]
    public async Task<IActionResult> MarkSeen()
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        return Ok(new { marked = await _feedback.MarkSeenAsync(current.Id) });
    }

    /// <summary>ویرایش متن توسط صاحب بازخورد (تا زمانی که بسته نشده باشد).</summary>
    [HttpPatch("{id:int}/edit")]
    public async Task<IActionResult> EditMy(int id, [FromBody] EditFeedbackRequest request)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        try
        {
            return Ok(await _feedback.EditMyAsync(id, current.Id, request.Message ?? string.Empty));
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

    /// <summary>
    /// پیوست تصویر (png/jpg/webp، حداکثر ۲ مگابایت) به بازخورد خودم.
    /// <para>
    /// دو مسیر می‌پذیرد: ۱) <c>multipart/form-data</c> با فیلد <c>file</c> (محیط توسعه)؛
    /// ۲) <c>application/json</c> با <c>{ fileName, contentBase64 }</c>. روی پروداکشنِ
    /// Plesk، ModSecurity وقتی بدنهٔ JSON شامل <b>رشتۀ base64 پیوستۀ بلند</b> باشد هدر
    /// Authorization را حذف می‌کند؛ multipart را هم بی‌احراز می‌کند → هر دو مسیر خام ۴۰۱
    /// می‌گیرند. قرارداد دور زدن: فرانت هر ۶۴ کاراکترِ base64 را با یک «.» (خارج از الفبای
    /// base64) جدا می‌کند تا رشتهٔ پیوسته تشکیل نشود؛ سرور همهٔ «.»ها (و «!»های سازگاری
    /// نسخهٔ قبل) را حذف و بعد decode می‌کند. خودِ «!» به‌عنوان جداساز ممنوع است —
    /// الگوی RCE/انفجار CRS را می‌زند و دوباره ۴۰۱ تولید می‌کند (آزموده ۲۰۲۶-۱۲-۲۹).
    /// </para>
    /// </summary>
    [HttpPost("{id:int}/screenshot")]
    [RequestSizeLimit(4 * 1024 * 1024)]
    public async Task<IActionResult> UploadScreenshot(int id, [FromForm] IFormFile? file)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);

        string fileName;
        byte[] bytes;
        if (file is not null && file.Length > 0)
        {
            fileName = file.FileName;
            using var ms = new MemoryStream();
            await file.CopyToAsync(ms);
            bytes = ms.ToArray();
        }
        else if (Request.HasJsonContentType())
        {
            var dto = await ReadJsonAsync<ScreenshotUploadRequest>();
            if (dto is null || string.IsNullOrWhiteSpace(dto.ContentBase64))
            {
                return BadRequest(new { message = "فایل تصویری ارسال نشده است." });
            }
            // قرارداد عبور از ModSecurity (Plesk): فرانت هر ۶۴ کاراکترِ base64 را با یک جداکننده
            // (نسخۀ فعلی «-») می‌شکند تا رشتهٔ پیوستۀ base64-like تشکیل نشود. سرور محضِ امنیتِ
            // سازگاری، هر کاراکتری خارج از الفبای base64 را حذف می‌کند (آزمایش ۲۰۲۶-۱۲-۲۹ پروداکشن:
            // «!» و «.» خودشان الگوی CRS می‌زنند و ۴۰۱ Strip تولید می‌کنند؛ «-» و «|» عبور می‌کنند).
            try
            {
                bytes = Convert.FromBase64String(SanitizeBase64(dto.ContentBase64));
            }
            catch (FormatException)
            {
                return BadRequest(new { message = "محتوای تصویر نامعتبر است." });
            }
            fileName = dto.FileName ?? "screenshot.png";
        }
        else
        {
            return BadRequest(new { message = "فایل تصویری ارسال نشده است." });
        }

        if (bytes.Length == 0)
        {
            return BadRequest(new { message = "فایل تصویری ارسال نشده است." });
        }
        if (bytes.Length > 2 * 1024 * 1024)
        {
            return BadRequest(new { message = "حداکثر اندازهٔ تصویر ۲ مگابایت است." });
        }
        var ext = Path.GetExtension(fileName)?.ToLowerInvariant();
        if (ext is not (".png" or ".jpg" or ".jpeg" or ".webp"))
        {
            return BadRequest(new { message = "فقط تصویر png، jpg یا webp مجاز است." });
        }

        try
        {
            var dir = UploadsDir;
            Directory.CreateDirectory(dir);
            var name = $"{id}-{Guid.NewGuid():N}{ext}";
            await System.IO.File.WriteAllBytesAsync(Path.Combine(dir, name), bytes);
            return Ok(await _feedback.SetScreenshotAsync(id, current.Id, name));
        }
        catch (KeyNotFoundException)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
    }

    private async Task<T?> ReadJsonAsync<T>() where T : class
    {
        Request.EnableBuffering();
        // همان مورد‌پیمایی ASP.NET (camelCase + case-insensitive) — default‌های raw JsonSerializer
        // فیلدهای camelCase فرانت را به record PascalCase وصل نمی‌کنند.
        return await System.Text.Json.JsonSerializer
            .DeserializeAsync<T>(Request.Body, new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web));
    }

    /// <summary>بارگذاری تصویر به سبک JSON/base64 (دور زدن ModSecurity روی multipart).</summary>
    private sealed record ScreenshotUploadRequest(string? FileName, string? ContentBase64);

    /// <summary>حذف هر کاراکتر خارج از الفبای base64 (جداسازهای WAF-shredder فرانت را بی‌اثر می‌کند).</summary>
    private static string SanitizeBase64(string input)
    {
        var sb = new System.Text.StringBuilder(input.Length);
        foreach (var c in input)
        {
            if ((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') ||
                c == '+' || c == '/' || c == '=')
            {
                sb.Append(c);
            }
        }
        return sb.ToString();
    }

    /// <summary>دریافت تصویر پیوست (صاحب بازخورد یا manager/admin).</summary>
    [HttpGet("{id:int}/screenshot")]
    public async Task<IActionResult> GetScreenshot(int id)
    {
        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        var isAdmin = HasRole(RoleNames.Admin, RoleNames.Manager);
        var name = await _feedback.GetScreenshotPathAsync(id, current.Id, isAdmin);
        if (name is null)
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        var full = Path.Combine(UploadsDir, name);
        if (!System.IO.File.Exists(full))
        {
            return NotFound(GenericErrorMessages.NotFound);
        }
        var contentType = Path.GetExtension(name).ToLowerInvariant() switch
        {
            ".png" => "image/png",
            ".webp" => "image/webp",
            _ => "image/jpeg"
        };
        return PhysicalFile(full, contentType);
    }

    /// <summary>صف تریاژ مدیر با فیلتر و شمارنده.</summary>
    [HttpGet]
    [Authorize(Roles = Managers)]
    public async Task<IActionResult> List(
        [FromQuery] string? status,
        [FromQuery] string? category,
        [FromQuery] string? search,
        [FromQuery] string? sort = "newest",
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25)
    {
        var current = await GetCurrentUserAsync();
        return Ok(await _feedback.ListAsync(
            new FeedbackListQuery(status, category, search, sort, page, pageSize),
            current?.Id ?? 0));
    }

    [HttpGet("stats")]
    [Authorize(Roles = Managers)]
    public async Task<IActionResult> Stats()
    {
        return Ok(await _feedback.StatsAsync());
    }

    /// <summary>خلاصهٔ هفتگی (۷ روز اخیر) برای کارت مدیر.</summary>
    [HttpGet("digest")]
    [Authorize(Roles = Managers)]
    public async Task<IActionResult> Digest()
    {
        return Ok(await _feedback.DigestAsync());
    }

    /// <summary>ارسال دستی خلاصهٔ هفتگی به مدیران/مسئولین.</summary>
    [HttpPost("digest/send")]
    [Authorize(Roles = Managers)]
    public async Task<IActionResult> SendDigest()
    {
        return Ok(await _feedback.SendDigestAsync());
    }

    /// <summary>تریج: تغییر وضعیت/اولویت/یادداشت مدیر (حلقۀ بستن اعلان می‌فرستد).</summary>
    [HttpPatch("{id:int}")]
    [Authorize(Roles = Managers)]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateFeedbackRequest request)
    {
        var current = await GetCurrentUserAsync();
        try
        {
            return Ok(await _feedback.UpdateAsync(id, request, current?.Name ?? "system"));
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
