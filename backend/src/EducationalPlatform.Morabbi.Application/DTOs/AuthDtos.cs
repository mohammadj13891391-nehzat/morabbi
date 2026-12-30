using EducationalPlatform.Morabbi.Application.Constants;

namespace EducationalPlatform.Morabbi.Application.DTOs;

public record AuthUserDto(
    int Id,
    string Name,
    string Phone,
    string? NationalId,
    string Role,
    int? BranchId,
    int? MaktabId,
    string ApprovalStatus,
    int TotalPoints,
    int RecognitionsCount,
    string? TrainingLoop,
    string? RequestedRole = null,
    string? SecondRole = null,
    string? SecondRoleStatus = null,
    string? BranchName = null,
    /// <summary>همۀ نقش‌های کاربر (اصلی + تکمیلی) با وضعیت — منبع نمایش UI.</summary>
    List<UserRoleItemDto>? RoleItems = null,
    /// <summary>جنسیت: male | female | null — برای عنوان «آقای/خانم».</summary>
    string? Gender = null,
    /// <summary>شعبه‌های مؤثر کاربر (اصلی + اضافی) — برای نقش‌های سراسری خالی.</summary>
    int[]? BranchIds = null
)
{
    /// <summary>نقش‌های واقعی کاربر (نقش اصلی + نقش دوم تأییدشده + تکمیلی تأییدشده).</summary>
    public string[] Roles => AllRoles ?? RoleNames.ActiveRoles(Role, SecondRole, SecondRoleStatus);

    /// <summary>مجموعۀ کامل نقش‌ها (سرور از دیتابیس محاسبه و پر می‌کند).</summary>
    public string[]? AllRoles { get; init; }

    /// <summary>نقش‌هایی که کاربر می‌تواند بدون خروج به آن‌ها سوییچ کند (تأییدشده‌ها).</summary>
    public string[] SwitchableRoles => Roles;

    /// <summary>
    /// آیا کاربر رمز محلی دارد (ثبت‌نام با رمز) یا فقط از طریق نهضت‌پلس (OIDC) وارد می‌شود.
    /// حساب‌های SSO رمز محلی ندارند؛ فرانت با این پرچم فرم «تغییر رمز» را پنهان می‌کند
    /// (بازخورد #50: خطای گمراه‌کنندۀ «رمز فعلی نادرست» برای این حساب‌ها).
    /// </summary>
    public bool HasLocalPassword { get; init; } = true;
}

/// <summary>یک ردیف نقش در نمایش چندنقشی.</summary>
public record UserRoleItemDto(string Role, string Status, DateTime? RequestedAt = null, DateTime? ApprovedAt = null);

public record SwitchRoleRequest(string? Role);

public record LocalLoginRequest(string Phone, string Password);

public record LocalLoginResponse(string Token, AuthUserDto User);

/// <summary>
/// هویت کاربر همان‌طور که از access_token سرویس احراز هویت متمرکز (otuh2) استخراج می‌شود.
/// sub = کد ملی؛ نقش‌ها پیشوند سیستم (mr:/sy:/...) دارند و قبل از این نرمال‌ شده‌اند.
/// طبق otuh2 «۱.۶»، کاربر بدون تلفن اصلاً claim تلفن ندارد ⇒ Phone می‌تواند null باشد.
/// </summary>
public record OidcUserProfile(
    string Subject,
    string? Name,
    string? Phone,
    string? Role,
    IReadOnlyList<string>? Roles = null
);

public record RegisterRequest(
    string Phone,
    string Name,
    string? NationalId,
    string Password,
    string RequestedRole,
    int? BranchId,
    int? MaktabId
);

public record ApproveUserRequest(int UserId, bool Approved);

public record ChangePasswordRequest(string OldPassword, string NewPassword);

/// <summary>درخواست نقش دوم از سوی خود کاربر (منتهی به تأیید مدیر).</summary>
public record RequestSecondRoleRequest(string Role, int? BranchId, string? Reason);

/// <summary>تأیید یا رد یک درخواست نقش توسط مدیر. Role=null یعنی تنها درخواست در انتظار.</summary>
public record ReviewSecondRoleRequest(int UserId, bool Approved, string? Note, string? Role = null);
