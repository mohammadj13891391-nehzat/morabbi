namespace EducationalPlatform.Morabbi.Application.DTOs;

/// <summary>
/// نمایش تاریخچۀ ویرایش — لاغر و بدون فیلدهای حساس کاربر.
/// </summary>
public record DocumentRevisionDto(
    int Id,
    int EditorId,
    string EditorName,
    string? Summary,
    /// <summary>JSON آرایۀ فیلدهای تغییرکرده: [{field,label,before,after}].</summary>
    string Changes,
    DateTime CreatedAt
);