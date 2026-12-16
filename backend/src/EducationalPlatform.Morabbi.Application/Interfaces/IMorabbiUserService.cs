using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Domain.Entities;

namespace EducationalPlatform.Morabbi.Application.Interfaces;

public interface IMorabbiUserService
{
    Task<LocalLoginResponse?> LocalLoginAsync(string phone, string password);
    Task<AuthUserDto> RegisterAsync(RegisterRequest request);
    Task<List<AuthUserDto>> GetPendingApprovalsAsync();
    Task<List<AuthUserDto>> GetPendingSecondRoleRequestsAsync();
    Task<AuthUserDto> ApproveUserAsync(int userId, bool approved, string approvedByName);
    Task<AuthUserDto> RequestSecondRoleAsync(int userId, RequestSecondRoleRequest request);
    Task<AuthUserDto> ReviewSecondRoleAsync(int userId, bool approved, string approvedByName);
    Task ChangePasswordAsync(int userId, string oldPassword, string newPassword);
    Task<AuthUserDto?> FindByIdAsync(int id);
    Task<MorabbiUser?> FindByPhoneAsync(string phone);
    Task<MorabbiUser?> FindByOidcSubjectAsync(string subject);
    Task<List<AuthUserDto>> GetAllAsync();
    Task<MorabbiUser> CreateFromOidcAsync(string subject, string role, string? name = null);
    Task UpdateRoleFromClaimsAsync(int userId, string role);
    /// <summary>
    /// ورود از طریق سرویس احراز هویت متمرکز (مدل BFF): حساب را می‌یابد یا می‌سازد،
    /// هویت (OidcSubject/NationalId) را پیوند می‌زند و توکن محلی صادر می‌کند.
    /// در وضعیت غیرمجاز (ردشده/معلق/غیرفعال) InvalidOperationException می‌دهد.
    /// </summary>
    Task<LocalLoginResponse> OidcLoginAsync(OidcUserProfile profile);
}
