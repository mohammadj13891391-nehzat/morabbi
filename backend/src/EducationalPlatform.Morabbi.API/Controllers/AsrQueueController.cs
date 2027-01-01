using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

/// <summary>
/// صف تبدیل صوت به متن (مدل C): مربی فایل صوتی را در صف می‌گذارد؛
/// worker محلی (nehzat-asr روی دستگاه کاربر) پردازش و نتیجه را بازمی‌کَنَد.
/// فایل‌ها در App_Data/asr-queue نگه داشته می‌شوند.
/// </summary>
[ApiController]
[Route("api/ai")]
public class AsrQueueController : MorabbiControllerBase
{
    private static readonly string[] AllowedExt = { ".wav", ".mp3", ".m4a", ".ogg", ".flac", ".webm" };
    private const long MaxBytes = 25 * 1024 * 1024;

    private readonly IConfiguration _config;

    public AsrQueueController(IMorabbiUserService userService, IConfiguration config)
        : base(userService)
    {
        _config = config;
    }

    private string QueueDir
    {
        get
        {
            var dir = _config["AsrQueue:Dir"] ?? "App_Data/asr-queue";
            var full = Path.GetFullPath(dir);
            Directory.CreateDirectory(full);
            return full;
        }
    }

    private static string SafeId(string id) =>
        id is not null && id.Length <= 64
            && id.All(c => char.IsAsciiDigit(c) || (c >= 'a' && c <= 'f') || c is '-' or '_')
            ? id : "";

    [HttpPost("transcribe-queue")]
    [RequestSizeLimit(26 * 1024 * 1024)]
    public async Task<IActionResult> Enqueue(IFormFile file)
    {
        if (file is null || file.Length == 0)
        {
            return BadRequest(new { message = "فایل صوتی ارسال نشد." });
        }
        if (file.Length > MaxBytes)
        {
            return BadRequest(new { message = "حداکثر اندازه فایل ۲۵ مگابایت است." });
        }
        var ext = Path.GetExtension(file.FileName)?.ToLowerInvariant();
        if (ext is null || !AllowedExt.Contains(ext))
        {
            return BadRequest(new { message = "پسوند مجاز نیست (wav, mp3, m4a, ogg, flac, webm)." });
        }

        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);

        var id = Guid.NewGuid().ToString("N");
        var dir = QueueDir;
        var audioPath = Path.Combine(dir, id + ".audio");
        var metaPath = Path.Combine(dir, id + ".json");

        await using (var fs = System.IO.File.Create(audioPath))
        {
            await file.CopyToAsync(fs);
        }
        var meta = System.Text.Json.JsonSerializer.Serialize(new
        {
            id,
            user = current.Id,
            userName = current.Name,
            status = "pending",
            fileName = file.FileName,
            createdAt = DateTime.UtcNow.ToString("o")
        });
        await System.IO.File.WriteAllTextAsync(metaPath, meta);

        return Ok(new { id, status = "pending" });
    }

    /// <summary>فهرست صف (پشتیبان/مدیر) — worker از این استفاده می‌کند.</summary>
    [HttpGet("transcribe-queue")]
    [Authorize(Roles = "admin,manager")]
    public IActionResult ListQueue([FromQuery] string status = "pending")
    {
        var dir = QueueDir;
        var items = new List<object>();
        foreach (var f in Directory.EnumerateFiles(dir, "*.json"))
        {
            try
            {
                var node = System.Text.Json.Nodes.JsonNode.Parse(System.IO.File.ReadAllText(f));
                if (node is System.Text.Json.Nodes.JsonObject obj
                    && obj["status"]?.GetValue<string>() == status)
                {
                    // شناسه همیشه از نام فایل می‌آید — متادیتای قدیمی ممکن است
                    // این فیلد را در محتوا از دست داده باشد (نسخه‌های پیشین).
                    obj["id"] = Path.GetFileNameWithoutExtension(f);
                    items.Add(obj);
                }
            }
            catch (System.Text.Json.JsonException)
            {
            }
        }
        return Ok(items);
    }

    /// <summary>دانلود فایل صوتیِ یک نمونهٔ صف (پشتیبان/مدیر) — worker از این استفاده می‌کند.</summary>
    [HttpGet("transcribe-queue/{id}/audio")]
    [Authorize(Roles = "admin,manager")]
    public IActionResult GetAudio(string id)
    {
        var safeId = SafeId(id);
        if (string.IsNullOrEmpty(safeId)) return BadRequest(new { message = "شناسۀ نامعتبر." });
        var path = Path.Combine(QueueDir, safeId + ".audio");
        if (!System.IO.File.Exists(path)) return NotFound(GenericErrorMessages.NotFound);
        return File(System.IO.File.ReadAllBytes(path), "application/octet-stream", safeId + ".audio");
    }

    /// <summary>ثبت نتیجه توسط worker (پشتیبان/مدیر).</summary>
    [HttpPost("transcribe-result/{id}")]
    [Authorize(Roles = "admin,manager")]
    public async Task<IActionResult> Complete(string id, [FromBody] CompleteAsrRequest request)
    {
        var safeId = SafeId(id);
        if (string.IsNullOrEmpty(safeId)) return BadRequest(new { message = "شناسۀ نامعتبر." });
        var metaPath = Path.Combine(QueueDir, safeId + ".json");
        if (!System.IO.File.Exists(metaPath)) return NotFound(GenericErrorMessages.NotFound);
        var text = (request?.Text ?? "").Trim();

        // متادیتای قبلی (id، user، userName، fileName، createdAt) حفظ می‌شود —
        // در غیر این صورت کلکشنِ داده برای آموزش مدل نمی‌تواند فایل صوتی را پیدا کند.
        var prev = System.Text.Json.JsonDocument.Parse(await System.IO.File.ReadAllTextAsync(metaPath)).RootElement;
        var merged = new Dictionary<string, object>();
        foreach (var prop in prev.EnumerateObject())
        {
            merged[prop.Name] = prop.Value.ValueKind switch
            {
                System.Text.Json.JsonValueKind.String => prop.Value.GetString()!,
                System.Text.Json.JsonValueKind.Number => prop.Value.GetDouble(),
                System.Text.Json.JsonValueKind.True => true,
                System.Text.Json.JsonValueKind.False => false,
                System.Text.Json.JsonValueKind.Null => null!,
                _ => (object)prop.Value.Clone()
            };
        }
        merged["status"] = "done";
        merged["text"] = text;
        merged["finishedAt"] = DateTime.UtcNow.ToString("o");
        await System.IO.File.WriteAllTextAsync(metaPath, System.Text.Json.JsonSerializer.Serialize(merged));
        return Ok(new { id = safeId, status = "done" });
    }

    /// <summary>مربی نتیجهٔ صفِ خودش را می‌کَنَد؛ اگر هنوز pending است، ۲۰۲ می‌دهد.</summary>
    [HttpGet("transcribe-result/{id}")]
    public async Task<IActionResult> Result(string id)
    {
        var safeId = SafeId(id);
        if (string.IsNullOrEmpty(safeId)) return BadRequest(new { message = "شناسۀ نامعتبر." });
        var metaPath = Path.Combine(QueueDir, safeId + ".json");
        if (!System.IO.File.Exists(metaPath)) return NotFound(GenericErrorMessages.NotFound);
        var doc = System.Text.Json.JsonDocument.Parse(System.IO.File.ReadAllText(metaPath));
        var user = doc.RootElement.TryGetProperty("user", out var u) ? u.GetInt32() : 0;
        var status = doc.RootElement.TryGetProperty("status", out var st) ? st.GetString() : "pending";

        if (status != "done")
        {
            // pending فقط مالک/مدیر وضعیت را می‌بیند؛ متن داده نمی‌شود
            return Accepted(new { id = safeId, status, message = "در صف پردازش است؛ به‌محض آماده شدن متن نمایش داده می‌شود." });
        }

        var current = await GetCurrentUserAsync();
        if (current is null) return Unauthorized(GenericErrorMessages.Unauthorized);
        if (!IsStaff && user != current.Id)
        {
            return StatusCode(StatusCodes.Status403Forbidden, GenericErrorMessages.Forbidden);
        }

        var text = doc.RootElement.TryGetProperty("text", out var t) ? t.GetString() ?? "" : "";
        return Ok(new { id = safeId, status = "done", text });
    }
}

public record CompleteAsrRequest(string? Text);
