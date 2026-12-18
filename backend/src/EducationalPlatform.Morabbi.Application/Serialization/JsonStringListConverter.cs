using System.Text.Json;
using System.Text.Json.Serialization;

namespace EducationalPlatform.Morabbi.Application.Serialization;

/// <summary>
/// مبدل JSON برای فیلدهایی که در دیتابیس «رشتهٔ JSON آرایه» هستند
/// (مانند Objectives / QuranRefs / HadithRefs / Sources / RubricLevels).
/// در ورودی هر سه شکل را می‌پذیرد و یک قالب استاندارد تحویل می‌دهد:
///   • رشتهٔ JSON آرایهٔ معتبر  → همان (نرمال‌شده)
///   • آرایهٔ واقعی JSON        → تبدیل به رشتهٔ استاندارد
///   • متن آزاد «a، b»          → تبدیل به ["a","b"]
/// در خروجی نیز مقدار را رشته می‌نویسد تا شکل پاسخ API تغییر نکند.
/// </summary>
public sealed class JsonStringListConverter : JsonConverter<string?>
{
    public override string? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.Null)
        {
            return null;
        }

        if (reader.TokenType == JsonTokenType.String)
        {
            var text = reader.GetString();
            return string.IsNullOrWhiteSpace(text) ? text : JsonList.Normalize(text);
        }

        using var document = JsonDocument.ParseValue(ref reader);
        return JsonList.Normalize(document.RootElement.GetRawText());
    }

    public override void Write(Utf8JsonWriter writer, string? value, JsonSerializerOptions options)
    {
        writer.WriteStringValue(value);
    }
}
