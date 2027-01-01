using System.Text.Json;
using System.Text.Json.Serialization;

namespace EducationalPlatform.Morabbi.Application.Utilities;

/// <summary>
/// مقایسهٔ دو مقدار و ساختار diff برای نمایش تاریخچهٔ ویرایش.
/// </summary>
public record FieldChange
{
    [JsonPropertyName("field")]
    public string Field { get; init; } = string.Empty;

    [JsonPropertyName("label")]
    public string Label { get; init; } = string.Empty;

    [JsonPropertyName("before")]
    public string? Before { get; init; }

    [JsonPropertyName("after")]
    public string? After { get; init; }
}

public static class FieldDiff
{
    private static readonly JsonSerializerOptions Readable = new()
    {
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        WriteIndented = false
    };

    /// <summary>
    /// لیست فیلدهای تغییرکرده با قبل/بعد. اگر هیچ فیلدی تغییر نکرده باشد، آرایه خالی برمی‌گرداند.
    /// قرارداد: <c>after == null</c> یعنی «فیلد ارسال نشده» (همان قرارداد ApplyUpdate) و تغییر ثبت نمی‌شود.
    /// </summary>
    public static List<FieldChange> Compute(params (string field, string label, string? before, string? after)[] pairs)
    {
        var changes = new List<FieldChange>();
        foreach (var (field, label, before, after) in pairs)
        {
            if (after is null) continue; // ارسال نشده = بدون تغییر
            if (!string.Equals(before ?? string.Empty, after, StringComparison.Ordinal))
            {
                changes.Add(new FieldChange
                {
                    Field = field,
                    Label = label,
                    Before = string.IsNullOrEmpty(before) ? null : before,
                    After = string.IsNullOrEmpty(after) ? null : after
                });
            }
        }
        return changes;
    }

    /// <summary>
    /// لیست تغییرات را به JSON برای ذخیره در دیتابیس تبدیل می‌کند.
    /// </summary>
    public static string ToJson(IEnumerable<FieldChange> changes) => JsonSerializer.Serialize(changes, Readable);

    /// <summary>
    /// خلاصهٔ کوتاه از تغییرات برای نمایش سریع.
    /// </summary>
    public static string Summarize(IEnumerable<FieldChange> changes)
    {
        var list = changes.ToList();
        if (list.Count == 0) return "بدون تغییر";
        if (list.Count == 1) return $"فیلد «{list[0].Label}» تغییر کرد.";
        return $"{list.Count} فیلد تغییر کرد.";
    }
}