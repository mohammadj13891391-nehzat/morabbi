using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using EducationalPlatform.Morabbi.Infrastructure.Security;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.Infrastructure.Services;

public class MorabbiUserService : IMorabbiUserService
{
    private readonly AppDbContext _db;
    private readonly ITokenService _tokenService;

    public MorabbiUserService(AppDbContext db, ITokenService tokenService)
    {
        _db = db;
        _tokenService = tokenService;
    }

    public async Task<LocalLoginResponse?> LocalLoginAsync(string phone, string password)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Phone == phone);
        if (user is null || user.PasswordHash is null || !PasswordHasher.Verify(password, user.PasswordHash))
        {
            return null;
        }
        if (user.ApprovalStatus == "rejected") return null;
        if (user.ApprovalStatus == "pending") return null;
        if (!user.Active) return null;

        var token = _tokenService.CreateToken(user);
        return new LocalLoginResponse(token, ToDto(user));
    }

    public async Task<AuthUserDto> RegisterAsync(RegisterRequest request)
    {
        var existing = await _db.Users.FirstOrDefaultAsync(u => u.Phone == request.Phone);
        if (existing is not null)
        {
            throw new InvalidOperationException("این شماره تلفن قبلاً ثبت شده است.");
        }
        if (request.NationalId is not null)
        {
            var byNational = await _db.Users.AnyAsync(u => u.NationalId == request.NationalId);
            if (byNational) throw new InvalidOperationException("این کد ملی قبلاً ثبت شده است.");
        }

        var role = RoleNames.All.Contains(request.RequestedRole) ? request.RequestedRole : RoleNames.Coach;

        // مربی، مربی یار، دستیار مربی و مسئول شعبه حتماً باید شعبه داشته باشند؛
        // بدون شعبه نیمی از دسترسی‌ها و گزارش‌های شعبه‌ای از کار می‌افتد.
        if (RoleNames.RequiresBranch.Contains(role))
        {
            if (request.BranchId is null)
            {
                throw new InvalidOperationException($"انتخاب شعبه برای نقش «{RoleNames.Label(role)}» الزامی است.");
            }
            if (!await _db.Branches.AnyAsync(b => b.Id == request.BranchId))
            {
                throw new InvalidOperationException("شعبۀ انتخابی در سامانه وجود ندارد.");
            }
        }

        var user = new MorabbiUser
        {
            Name = request.Name,
            Phone = request.Phone,
            NationalId = request.NationalId,
            PasswordHash = PasswordHasher.Hash(request.Password),
            Role = role,
            RequestedRole = role,
            BranchId = request.BranchId,
            MaktabId = request.MaktabId,
            ApprovalStatus = "pending"
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        return ToDto(user);
    }

    public async Task<List<AuthUserDto>> GetPendingApprovalsAsync()
    {
        var users = await _db.Users
            .Include(u => u.Branch)
            .Where(u => u.ApprovalStatus == "pending")
            .OrderByDescending(u => u.CreatedAt)
            .ToListAsync();
        return users.Select(ToDto).ToList();
    }

    public async Task<AuthUserDto> ApproveUserAsync(int userId, bool approved, string approvedByName)
    {
        var user = await _db.Users
            .Include(u => u.Branch)
            .FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new KeyNotFoundException("User not found");

        if (approved)
        {
            var role = RoleNames.IsKnown(user.RequestedRole) ? user.RequestedRole! : user.Role;
            if (RoleNames.RequiresBranch.Contains(role) && !user.BranchId.HasValue)
            {
                throw new InvalidOperationException(
                    $"نقش «{RoleNames.Label(role)}» نیازمند شعبه است؛ پیش از تأیید، شعبۀ این فرد را انتخاب کنید.");
            }
            user.ApprovalStatus = RoleNames.Approved;
            user.Role = role;
        }
        else
        {
            user.ApprovalStatus = RoleNames.Rejected;
        }

        user.ApprovedBy = approvedByName;
        user.ApprovedAt = DateTime.UtcNow;
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return ToDto(user);
    }

    public async Task<List<AuthUserDto>> GetPendingSecondRoleRequestsAsync()
    {
        var users = await _db.Users
            .Include(u => u.Branch)
            .Where(u => u.SecondRoleStatus == RoleNames.Pending)
            .OrderByDescending(u => u.SecondRoleRequestedAt)
            .ToListAsync();
        return users.Select(ToDto).ToList();
    }

    /// <summary>کاربر می‌تواند برای خود نقش دوم درخواست بدهد (تأیید با مدیر).</summary>
    public async Task<AuthUserDto> RequestSecondRoleAsync(int userId, RequestSecondRoleRequest request)
    {
        var user = await _db.Users.FindAsync(userId)
            ?? throw new KeyNotFoundException("User not found");

        var requested = request.Role?.Trim() ?? string.Empty;
        if (!RoleNames.All.Contains(requested))
        {
            throw new InvalidOperationException("نقش درخواستی معتبر نیست.");
        }
        if (requested == user.Role)
        {
            throw new InvalidOperationException("این نقش، همان نقش اصلی شماست.");
        }
        if (user.SecondRole == requested && user.SecondRoleStatus == RoleNames.Pending)
        {
            throw new InvalidOperationException("درخواست شما برای این نقش قبلاً ثبت شده و در انتظار تأیید است.");
        }
        if (user.SecondRole == requested && user.SecondRoleStatus == RoleNames.Approved)
        {
            throw new InvalidOperationException("این نقش از پیش برای شما فعال است.");
        }

        user.SecondRole = requested;
        user.SecondRoleStatus = RoleNames.Pending;
        user.SecondRoleRequestedAt = DateTime.UtcNow;

        // اگر نقش دوم به شعبه نیاز دارد، شعبه هم باید مشخص باشد (یا از قبل، یا در همین درخواست).
        if (RoleNames.RequiresBranch.Contains(requested))
        {
            if (request.BranchId is not null)
            {
                if (!await _db.Branches.AnyAsync(b => b.Id == request.BranchId))
                {
                    throw new InvalidOperationException("شعبۀ انتخابی در سامانه وجود ندارد.");
                }
                user.BranchId = request.BranchId;
            }
            else if (!user.BranchId.HasValue)
            {
                throw new InvalidOperationException(
                    $"نقش «{RoleNames.Label(requested)}» نیازمند شعبه است؛ شعبه را هم انتخاب کنید.");
            }
        }

        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return ToDto(user);
    }

    public async Task<AuthUserDto> ReviewSecondRoleAsync(int userId, bool approved, string approvedByName)
    {
        var user = await _db.Users
            .Include(u => u.Branch)
            .FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new KeyNotFoundException("User not found");
        if (user.SecondRoleStatus != RoleNames.Pending)
        {
            throw new InvalidOperationException("درخواست نقش دومی در انتظار تأیید نیست.");
        }

        if (approved && RoleNames.RequiresBranchFor(user.SecondRole) && !user.BranchId.HasValue)
        {
            throw new InvalidOperationException(
                $"نقش «{RoleNames.Label(user.SecondRole)}» نیازمند شعبه است؛ پیش از تأیید، شعبۀ این فرد را تعیین کنید.");
        }

        user.SecondRoleStatus = approved ? RoleNames.Approved : RoleNames.Rejected;
        user.SecondRoleApprovedBy = approvedByName;
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return ToDto(user);
    }

    public async Task ChangePasswordAsync(int userId, string oldPassword, string newPassword)
    {
        var user = await _db.Users.FindAsync(userId)
            ?? throw new KeyNotFoundException("User not found");
        if (user.PasswordHash is null || !PasswordHasher.Verify(oldPassword, user.PasswordHash))
        {
            throw new InvalidOperationException("رمز عبور فعلی نادرست است.");
        }
        user.PasswordHash = PasswordHasher.Hash(newPassword);
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
    }

    public async Task<AuthUserDto?> FindByIdAsync(int id)
    {
        var user = await _db.Users
            .Include(u => u.Branch)
            .FirstOrDefaultAsync(u => u.Id == id);
        return user is null ? null : ToDto(user);
    }

    public async Task<MorabbiUser?> FindByPhoneAsync(string phone)
    {
        return await _db.Users.FirstOrDefaultAsync(u => u.Phone == phone);
    }

    public async Task<MorabbiUser?> FindByOidcSubjectAsync(string subject)
    {
        return await _db.Users.FirstOrDefaultAsync(u => u.OidcSubject == subject);
    }

    public async Task<List<AuthUserDto>> GetAllAsync()
    {
        var users = await _db.Users.Include(u => u.Branch).OrderBy(u => u.Name).ToListAsync();
        return users.Select(ToDto).ToList();
    }

    public async Task<MorabbiUser> CreateFromOidcAsync(string subject, string role, string? name = null)
    {
        var knownRole = RoleNames.All.Contains(role) ? role : RoleNames.Coach;
        var user = new MorabbiUser
        {
            Name = name ?? subject,
            Phone = $"oidc-{subject}",
            OidcSubject = subject,
            Role = knownRole,
            ApprovalStatus = RoleNames.All.Contains(role) ? "approved" : "pending",
            Active = true
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        return user;
    }

    public async Task UpdateRoleFromClaimsAsync(int userId, string role)
    {
        if (!RoleNames.All.Contains(role)) return;
        var user = await _db.Users.FindAsync(userId);
        if (user is null || user.Role == role) return;
        user.Role = role;
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
    }

    private static AuthUserDto ToDto(MorabbiUser u) => new(
        u.Id, u.Name, u.Phone, u.NationalId, u.Role,
        u.BranchId, u.MaktabId, u.ApprovalStatus, u.TotalPoints, u.RecognitionsCount,
        u.TrainingLoop, u.RequestedRole, u.SecondRole, u.SecondRoleStatus, u.Branch?.Name
    );
}
