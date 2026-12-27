using System.Text.Json;
using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace EducationalPlatform.Morabbi.API.Controllers;

[ApiController]
[Route("api/training")]
public class TrainingController : MorabbiControllerBase
{
    private static readonly string[] AllowedExt = { ".wav", ".mp3", ".m4a", ".ogg", ".flac", ".webm" };
    private const long MaxBytes = 10 * 1024 * 1024;

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _config;

    public TrainingController(IMorabbiUserService userService, IHttpClientFactory httpClientFactory, IConfiguration config)
        : base(userService)
    {
        _httpClientFactory = httpClientFactory;
        _config = config;
    }

    [HttpPost("local-transcribe")]
    [RequestSizeLimit(11 * 1024 * 1024)]
    public async Task<IActionResult> LocalTranscribe([FromForm] IFormFile file, [FromForm] string? language = "fa")
    {
        if (file is null || file.Length == 0)
        {
            return BadRequest(new { message = "فایل صوتی ارسالی نامعتبر است." });
        }
        if (file.Length > MaxBytes)
        {
            return BadRequest(new { message = "حداکثر اندازه فایل ۱۰ مگابایت است." });
        }
        var ext = Path.GetExtension(file.FileName);
        if (ext is null || !AllowedExt.Contains(ext.ToLowerInvariant()))
        {
            return BadRequest(new { message = "پسوند فایل مجاز نیست (wav, mp3, m4a, ogg, flac, webm)." });
        }

        var url = _config["Whisper:TranscribeUrl"];
        if (string.IsNullOrWhiteSpace(url))
        {
            return StatusCode(503, new { message = "سرور ترنسکرایب پیکربندی نشده است." });
        }

        using var ms = new MemoryStream();
        await file.CopyToAsync(ms);

        try
        {
            var client = _httpClientFactory.CreateClient();
            client.Timeout = TimeSpan.FromMinutes(5);
            using var form = new MultipartFormDataContent();
            var fileContent = new ByteArrayContent(ms.ToArray());
            fileContent.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue(file.ContentType ?? "application/octet-stream");
            form.Add(fileContent, "file", file.FileName);
            form.Add(new StringContent(language ?? "fa"), "language");

            var resp = await client.PostAsync(url, form);
            var body = await resp.Content.ReadAsStringAsync();
            if (!resp.IsSuccessStatusCode)
            {
                return StatusCode(503, new { message = "سرور ترنسکرایب خطا داد." });
            }

            using var doc = JsonDocument.Parse(body);
            var text = doc.RootElement.TryGetProperty("text", out var t) ? t.GetString() ?? "" : "";
            return Ok(new { text });
        }
        catch (HttpRequestException)
        {
            return StatusCode(503, new { message = "سرور ترنسکرایب در دسترس نیست." });
        }
        catch (TaskCanceledException)
        {
            return StatusCode(503, new { message = "ترنسکرایب بیش از حد زمان برد. دوباره تلاش کنید." });
        }
    }

    [HttpPost("samples")]
    [RequestSizeLimit(11 * 1024 * 1024)]
    public async Task<IActionResult> SaveSample([FromForm] IFormFile file, [FromForm] string text)
    {
        if (file is null || file.Length == 0)
        {
            return BadRequest(new { message = "فایل صوتی ارسالی نامعتبر است." });
        }
        if (string.IsNullOrWhiteSpace(text))
        {
            return BadRequest(new { message = "متن تصحیح‌شده الزامی است." });
        }
        if (file.Length > MaxBytes)
        {
            return BadRequest(new { message = "حداکثر اندازه فایل ۱۰ مگابایت است." });
        }
        var ext = Path.GetExtension(file.FileName);
        if (ext is null || !AllowedExt.Contains(ext.ToLowerInvariant()))
        {
            return BadRequest(new { message = "پسوند فایل مجاز نیست (wav, mp3, m4a, ogg, flac, webm)." });
        }

        var dir = _config["Training:IncomingDir"];
        if (string.IsNullOrWhiteSpace(dir))
        {
            return StatusCode(503, new { message = "مسیر ذخیره‌سازی نمونه‌ها پیکربندی نشده است." });
        }
        Directory.CreateDirectory(dir);

        var filename = Guid.NewGuid().ToString("N") + ext.ToLowerInvariant();
        var path = Path.Combine(dir, filename);
        await using (var fs = System.IO.File.Create(path))
        {
            await file.CopyToAsync(fs);
        }

        var manifest = Path.Combine(dir, "manifest.jsonl");
        var line = JsonSerializer.Serialize(new
        {
            audio = filename,
            text,
            user = User.FindFirst("sub")?.Value,
            at = DateTime.UtcNow.ToString("o")
        });
        await System.IO.File.AppendAllTextAsync(manifest, line + Environment.NewLine);

        return Ok(new { id = filename, audioPath = "/training/" + filename });
    }

    [HttpGet("samples")]
    public async Task<IActionResult> ListSamples([FromQuery] int limit = 50)
    {
        var dir = _config["Training:IncomingDir"];
        var manifest = dir is not null ? Path.Combine(dir, "manifest.jsonl") : null;
        if (manifest is null || !System.IO.File.Exists(manifest))
        {
            return Ok(Array.Empty<object>());
        }

        limit = Math.Clamp(limit, 1, 200);
        var all = await System.IO.File.ReadAllLinesAsync(manifest);
        var items = new List<object>();
        foreach (var l in all.Where(x => !string.IsNullOrWhiteSpace(x)).TakeLast(limit).Reverse())
        {
            try
            {
                using var doc = JsonDocument.Parse(l);
                items.Add(JsonSerializer.SerializeToElement(doc.RootElement));
            }
            catch (JsonException)
            {
            }
        }
        return Ok(items);
    }
}
