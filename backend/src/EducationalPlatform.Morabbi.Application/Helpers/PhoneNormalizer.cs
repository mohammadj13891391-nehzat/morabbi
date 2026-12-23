using System.Text;

namespace EducationalPlatform.Morabbi.Application.Helpers;

/// <summary>
/// یکدست‌سازی ورودی‌های عددی کاربر: تبدیل ارقام فارسی/عربی به لاتین، حذف جداکننده‌ها
/// و نرمال‌سازی پیشوند موبایل. (بازخورد کاربران: ورود با ارقام فارسی یا 912... رد می‌شد.)
/// </summary>
public static class PhoneNormalizer
{
    /// <summary>فقط ارقام لاتین؛ ارقام فارسی (۰-۹) و عربی (٠-٩) تبدیل می‌شوند، بقیهٔ نویسه‌ها حذف.</summary>
    public static string DigitsOnly(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return string.Empty;
        var sb = new StringBuilder(input.Length);
        foreach (var ch in input)
        {
            if (ch >= '0' && ch <= '9') sb.Append(ch);
            else if (ch >= '۰' && ch <= '۹') sb.Append((char)('0' + (ch - '۰')));
            else if (ch >= '٠' && ch <= '٩') sb.Append((char)('0' + (ch - '٠')));
        }
        return sb.ToString();
    }

    /// <summary>
    /// نرمال‌سازی شمارهٔ موبایل به قالب 0XXXXXXXXXX؛ اگر ورودی رقمی نداشته باشد null می‌دهد.
    /// نمونه: «۰۹۱۲۱۱۱۰۰۰۱»، «912-111-0001»، «+۹۸۹۱۲۱۱۱۰۰۰۱» → «09121110001»
    /// </summary>
    public static string? NormalizeMobile(string? input)
    {
        var digits = DigitsOnly(input);
        if (digits.Length == 0) return null;
        if (digits.StartsWith("0098")) digits = "0" + digits[4..];
        else if (digits.StartsWith("98") && digits.Length == 12) digits = "0" + digits[2..];
        if (digits.Length == 10 && digits.StartsWith("9")) digits = "0" + digits;
        return digits;
    }

    /// <summary>
    /// شمارهٔ تلفن با ارقام لاتین (فارسی/عربی→لاتین، بدون فاصله/جداکننده)؛ بدون رقم = null.
    /// (بازخورد #34: فاصلهٔ انتهایی و ارقام فارسی در تلفن‌های ثبت‌شده.)
    /// </summary>
    public static string? CleanPhone(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return null;
        var digits = DigitsOnly(input);
        return digits.Length == 0 ? null : digits;
    }

    /// <summary>
    /// جستجوی کاربر با هر دو شکل ممکن: مقدار نرمال‌شده و مقدار خام (کاربران قدیمیِ نرمال‌نشده).
    /// </summary>
    public static string[] PhoneLookupCandidates(string? raw)
    {
        var normalized = NormalizeMobile(raw);
        var trimmed = raw?.Trim() ?? string.Empty;
        if (string.IsNullOrEmpty(normalized)) return [trimmed];
        if (normalized == trimmed) return [normalized];
        return [normalized, trimmed];
    }
}
