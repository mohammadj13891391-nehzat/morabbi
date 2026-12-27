using System.Text.Json;
using System.Text.Json.Nodes;

namespace EducationalPlatform.Morabbi.Application.Serialization;

/// <summary>
/// فیلدهای لیستی (Objectives / QuranRefs / HadithRefs / Sources) در دیتابیس به‌صورت
/// «یک رشتهٔ JSON» در ستون nvarchar(max) ذخیره می‌شوند (نه جدول فرزند).
/// این کلاس هر ورودی خامی (آرایهٔ JSON، رشتهٔ JSON، متن آزاد جداشده با ویرگول، null)
/// را به قالب استاندارد <c>["a","b"]</c> تبدیل می‌کند تا دادهٔ نیمه‌اعتبار در دیتابیس نماند.
/// </summary>
public static class JsonList
{
    /// <summary>مقدار پیش‌فرض ستون‌های لیستی.</summary>
    public const string Empty = "[]";

    private static readonly char[] Separators = ['،', ',', ';', '؛', '\n', '\r'];

    /// <summary>برای اینکه فارسی/عربی در دیتابیس خوانا بماند (\uXXXX نشود).</summary>
    private static readonly JsonSerializerOptions Readable = new()
    {
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping
    };

    /// <summary>متن خام را به رشتهٔ JSON آرایه تبدیل می‌کند؛ همیشه خروجی معتبر است.</summary>
    public static string Normalize(string? raw)
    {
        var text = raw?.Trim();
        if (string.IsNullOrEmpty(text))
        {
            return Empty;
        }

        JsonNode? node = null;
        try
        {
            node = JsonNode.Parse(text);
        }
        catch (JsonException)
        {
            node = null;
        }

        switch (node)
        {
            case JsonArray array:
                return Serialize(Clean(Items(array)));

            // رشتهٔ JSON مانند "متن، آزاد" → محتوای داخلی آن بررسی می‌شود
            case JsonValue value when value.TryGetValue(out string? inner):
                text = inner.Trim();
                break;

            // عدد / بولین / شیء → یک آیتم
            case not null:
                return Serialize(new[] { text });
        }

        return Serialize(SplitFreeText(text));
    }

    /// <summary>آیتم‌های لیست را بیرون می‌کشد (اگر JSON نباشد، متن آزاد را جدا می‌کند).</summary>
    public static List<string> ToItems(string? raw) => JsonSerializer.Deserialize<List<string>>(Normalize(raw)) ?? new List<string>();

    /// <summary>متن مناسب نمایش/خروجی (PDF، CSV)؛ اگر ورودی آرایهٔ JSON نبود، همان متن برمی‌گردد.</summary>
    public static string ToDisplay(string? raw, string separator = "، ")
    {
        var text = raw?.Trim();
        if (string.IsNullOrEmpty(text))
        {
            return string.Empty;
        }

        JsonNode? node = null;
        try
        {
            node = JsonNode.Parse(text);
        }
        catch (JsonException)
        {
            node = null;
        }

        switch (node)
        {
            case JsonArray array:
                return string.Join(separator, Clean(Items(array)));
            case JsonValue value when value.TryGetValue(out string? inner):
                return inner.Trim();
            default:
                return text;
        }
    }

    private static IEnumerable<string> Items(JsonArray array)
    {
        foreach (var item in array)
        {
            if (item is null)
            {
                continue;
            }

            yield return item is JsonValue value && value.TryGetValue(out string? text)
                ? text
                : item.ToJsonString();
        }
    }

    private static List<string> SplitFreeText(string text)
    {
        // شکل شکستهٔ آرایه مانند "[a، b" یا "['a'، 'b']" (JSON نامعتبر)
        var inner = text.Trim().TrimStart('[').TrimEnd(']');
        var parts = inner
            .Split(Separators, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(s => s.Trim('"', '\'').Trim());
        return Clean(parts);
    }

    private static List<string> Clean(IEnumerable<string> items)
    {
        var result = new List<string>();
        foreach (var item in items)
        {
            var trimmed = item.Trim();
            if (trimmed.Length > 0 && !result.Contains(trimmed))
            {
                result.Add(trimmed);
            }
        }

        return result;
    }

    private static string Serialize(IEnumerable<string> items) => JsonSerializer.Serialize(items.ToArray(), Readable);
}
