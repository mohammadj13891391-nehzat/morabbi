namespace EducationalPlatform.Morabbi.Application.Interfaces;

public record UpsertPolicyRequest(string Title, string? Description, string? Category,
    string? Status, string? Priority, DateTime? StartDate, DateTime? DueDate, List<int>? BranchIds);

/// <summary>به‌روزرسانی جزئی: هر فیلد null = بدون تغییر.</summary>
public record PolicyPatchRequest(string? Title, string? Description, string? Category,
    string? Status, string? Priority, DateTime? StartDate, DateTime? DueDate, List<int>? BranchIds);

public record PolicyBranchProgressRequest(int BranchId, int Percent, string? Notes);

public interface IPolicyService
{
    /// <summary>لیست سیاست‌ها + خلاصه پیشرفت شعب (staff) یا فقط سیاست‌های فعال (سایر نقش‌ها).</summary>
    Task<object> GetListAsync(string? status, string role, int? userBranchId);
    Task<object?> GetAsync(int id);
    Task<object?> CreateAsync(UpsertPolicyRequest request, int ownerId);
    Task<object?> UpdateAsync(int id, PolicyPatchRequest request);
    Task<bool> DeleteAsync(int id);
    /// <summary>ثبت/به‌روزرسانی درصد پیشرفت اجرای سیاست در یک شعبه.</summary>
    /// <param name="userBranchIds">شعبه‌های مدیرِ فعل (چندشعبگی)؛ null = نقش سراسری/غیرمدیر.</param>
    Task<object?> SetBranchProgressAsync(int policyId, PolicyBranchProgressRequest request,
        string role, int[]? userBranchIds);
}
