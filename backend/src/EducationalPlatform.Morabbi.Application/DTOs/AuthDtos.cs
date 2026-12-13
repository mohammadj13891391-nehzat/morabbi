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
    string? BranchName = null
)
{
    /// <summary>نقش‌های واقعی کاربر (نقش اصلی + نقش دوم تأییدشده).</summary>
    public string[] Roles => RoleNames.ActiveRoles(Role, SecondRole, SecondRoleStatus);
}

public record LocalLoginRequest(string Phone, string Password);

public record LocalLoginResponse(string Token, AuthUserDto User);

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

/// <summary>تأیید یا رد نقش دوم توسط مدیر.</summary>
public record ReviewSecondRoleRequest(int UserId, bool Approved, string? Note);
