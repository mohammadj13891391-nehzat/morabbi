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
    DateTime? SecondRoleRequestedAt
);

public record UserListQuery(
    string? Search,
    string? Role,
    int? BranchId,
    string? ApprovalStatus,
    /// <summary>onlyMissingBranch=true → کاربرانی که شعبه ندارند (برای تکمیل توسط مدیر).</summary>
    bool OnlyMissingBranch = false,
    bool IncludeInactive = true,
    int Page = 1,
    int PageSize = 25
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
    string? ApprovalStatus
);

public record DeleteUserResult(bool Deleted, bool Blocked, int BlockingRecords, string Message);
