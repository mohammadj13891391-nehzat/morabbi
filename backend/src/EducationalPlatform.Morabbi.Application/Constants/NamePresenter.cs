namespace EducationalPlatform.Morabbi.Application.Constants;

/// <summary>
/// قواعد نمایش نام کاربران. قانون حریم خصوصی: همهٔ افراد (غیر از مدیر کل و مدیر)
/// نام کوچک همکاران را نمی‌بینند — به‌جایش «آقای/خانم + نام خانوادگی» نمایش می‌شود.
/// نام خانوادگی = کلمهٔ آخرِ نام کامل (تصمیم محصول).
/// </summary>
public static class NamePresenter
{
    /// <summary>
    /// نام قابل نمایش برای یک بیننده.
    /// </summary>
    /// <param name="fullName">نام کامل (مثل «زهرا سادات موسوی»).</param>
    /// <param name="gender">male | female | null — null یعنی بدون عنوان (فقط نام خانوادگی).</param>
    /// <param name="canSeeFullNames">بیننده مدیر کل/مدیر است یا نام متعلق به خودش.</param>
    public static string? Present(string? fullName, string? gender, bool canSeeFullNames)
    {
        if (string.IsNullOrWhiteSpace(fullName)) return fullName;
        if (canSeeFullNames) return fullName;

        var last = LastWord(fullName);
        if (string.IsNullOrWhiteSpace(last)) return fullName;

        var title = (gender ?? string.Empty).Trim().ToLowerInvariant() switch
        {
            "male" => "آقای",
            "female" => "خانم",
            _ => null
        };

        return title is null ? last : $"{title} {last}";
    }

    /// <summary>کلمهٔ آخرِ نام کامل = نام خانوادگی (تصمیم محصول).</summary>
    public static string? LastWord(string? fullName)
    {
        if (string.IsNullOrWhiteSpace(fullName)) return fullName;
        var parts = fullName.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return parts.Length == 0 ? null : parts[^1];
    }
}
