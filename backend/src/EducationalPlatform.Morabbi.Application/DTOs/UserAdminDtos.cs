namespace EducationalPlatform.Morabbi.Application.DTOs;

/// <summary>رکورد فهرست کاربران در صفحۀ «مدیریت کاربران».</summary>
public record UserListItemDto(
    int Id,
    string Name,
    string Phone,
    string? NationalId,
    string Role,
    string? SecondRole,
    string? SecondRoleStatus,
    string? RequestedRole,
    int? BranchId,
    string? BranchName,
    string? TrainingLoop,
    string ApprovalStatus,
    bool Active,
    DateTime CreatedAt,
    DateTime? SecondRoleRequestedAt,
    /// <summary>همۀ نقش‌ها با وضعیت (نقش اصلی + تکمیلی‌ها) — منبع چип‌های UI.</summary>
    List<UserRoleItemDto>? RoleItems = null,
    /// <summary>نقش‌های فعال (تأییدشده) — برای «سوییچ» و فیلتر.</summary>
    string[]? ActiveRoleList = null,
    /// <summary>جنسیت: male | female | null.</summary>
    string? Gender = null,
    /// <summary>شعبه‌های مؤثر کاربر (اصلی + اضافی). برای نقش‌های سراسری خالی است.</summary>
    int[]? BranchIds = null,
    /// <summary>نام قابل نمایش با لحاظ حریم خصوصی (غیر از مدیران: «آقای/خانم + نام خانوادگی»).</summary>
    string? DisplayName = null
)
{
    /// <summary>نام نقش اصلی به فارسی (برای نمایش).</summary>
    public string RoleLabel => Application.Constants.RoleNames.Label(Role);
}

public record UserListQuery(
    string? Search,
    string? Role,
    int? BranchId,
    string? ApprovalStatus,
    /// <summary>onlyMissingBranch=true → کاربرانی که شعبه ندارند (برای تکمیل توسط مدیر).</summary>
    bool OnlyMissingBranch = false,
    bool IncludeInactive = true,
    int Page = 1,
    int PageSize = 25,
    /// <summary>بیننده مدیر کل/مدیر است؟ (برای پنهان‌سازی نام کوچک در ردیف‌ها).</summary>
    bool ViewerSeesFullNames = false,
    /// <summary>شعبه‌های بیننده (چندشعبگی مدیران شعبه). null = بدون فیلتر؛ خالی = هیچ ردیف.</summary>
    int[]? BranchIds = null,
    /// <summary>شناسۀ بیننده — خودش نام کامل خود را می‌بیند.</summary>
    int ViewerId = 0
);

public record UserListResult(
    List<UserListItemDto> Items,
    int Total,
    int PendingCount,
    int MissingBranchCount,
    int InactiveCount,
    int PendingSecondRoleCount
);

/// <summary>ویرایش کاربر توسط مدیر (فیلدهای null دست نمی‌خورند).</summary>
public record UpdateUserRequest(
    string? Name,
    string? Role,
    string? SecondRole,
    string? SecondRoleStatus,
    int? BranchId,
    int? MaktabId,
    string? TrainingLoop,
    bool? Active,
    string? ApprovalStatus,
    /// <summary>
    /// نقش درخواستی هنگام ثبت‌نام. مقدار = تغییر؛ رشتهٔ خالی = حذف؛ null = دست‌نخورده.
    /// (بازخورد: کاربر نقش اشتباهی انتخاب کرده و مدیر باید بتواند اصلاح کند.)
    /// </summary>
    string? RequestedRole = null,
    /// <summary>جنسیت: male | female | رشتهٔ خالی = حذف.</summary>
    string? Gender = null,
    /// <summary>
    /// مجموعهٔ کاملِ شعبه‌های کاربر (شعبهٔ اصلی = اولین مورد). null = دست‌نخورده.
    /// برای نقش‌های سراسری نادیده گرفته می‌شود (بی‌شعبه).
    /// </summary>
    int[]? BranchIds = null
);

/// <summary>مسئول/مدیر اجرایی یک شعبه — برای «ارتباط با مسؤول شعبه» (بازخورد #۲۰).</summary>
public record BranchManagerDto(int Id, string Name, string Phone, string Role);

/// <summary>اعزا/عزل نقش تکمیلی توسط مدیر.</summary>
public record ManageRoleRequest(
    string? Role,
    /// <summary>approved (پیش‌فرض) | pending | rejected</summary>
    string? Status = null
);

/// <summary>وضعیت نقش‌های یک کاربر پس از اعمال تغییر.</summary>
public record UserRolesResult(List<UserRoleItemDto> Roles, string[] ActiveRoles, string Message);

public record DeleteUserResult(bool Deleted, bool Blocked, int BlockingRecords, string Message);
