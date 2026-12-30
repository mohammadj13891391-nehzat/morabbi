using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Extensions;
using EducationalPlatform.Morabbi.Application.Helpers;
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
    private readonly IAuditService _audit;

    public MorabbiUserService(AppDbContext db, ITokenService tokenService, IAuditService audit)
    {
        _db = db;
        _tokenService = tokenService;
        _audit = audit;
    }

    /// <summary>کاربر + شعبه + شعبه‌های اضافی + نقش‌های تکمیلی (برای ActiveRoles/توکن/scope درست).</summary>
    private IQueryable<MorabbiUser> UsersWithRoles() =>
        _db.Users.Include(u => u.Branch).Include(u => u.Roles).Include(u => u.UserBranches);

    public async Task<LocalLoginResponse?> LocalLoginAsync(string phone, string password)
    {
        var user = await FindByPhoneAsync(phone);
        if (user is null || user.PasswordHash is null || !PasswordHasher.Verify(password, user.PasswordHash))
        {
            return null;
        }
        // بازخورد کاربران: پیام عام «رمز اشتباه» گمراه‌کننده بود؛ حالا وضعیت حساب جدا گزارش می‌شود.
        if (!user.Active)
            throw new InvalidOperationException("حساب شما غیرفعال شده است؛ با مدیر سامانه تماس بگیرید.");
        if (user.ApprovalStatus == RoleNames.Rejected)
            throw new InvalidOperationException("درخواست شما رد شده است؛ با مدیر شعبه تماس بگیرید.");
        if (user.ApprovalStatus == RoleNames.Pending)
            throw new InvalidOperationException("حساب شما هنوز در انتظار تأیید مدیر است؛ پس از تأیید با همین شماره وارد شوید.");

        var token = _tokenService.CreateToken(user);
        return new LocalLoginResponse(token, ToDto(user));
    }

    public async Task<AuthUserDto> RegisterAsync(RegisterRequest request)
    {
        // نرمال‌سازی تلفن هنگام ثبت‌نام: ارقام فارسی/عربی، جداکننده‌ها و پیشوند +۹۸ یکدست ذخیره شوند.
        var normalizedPhone = PhoneNormalizer.NormalizeMobile(request.Phone);
        if (normalizedPhone is null || normalizedPhone.Length != 11 || !normalizedPhone.StartsWith('0'))
        {
            throw new InvalidOperationException("شماره تلفن معتبر نیست؛ شمارهٔ همراه ۱۱ رقمی (مثل 09121110001) را وارد کنید.");
        }
        var existing = await FindByPhoneAsync(request.Phone);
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
            Phone = normalizedPhone,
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
        var users = await UsersWithRoles()
            .Where(u => u.ApprovalStatus == "pending")
            .OrderByDescending(u => u.CreatedAt)
            .ToListAsync();
        return users.Select(ToDto).ToList();
    }

    public async Task<AuthUserDto> ApproveUserAsync(int userId, bool approved, string approvedByName)
    {
        var user = await UsersWithRoles().FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new KeyNotFoundException("User not found");

        var oldRole = user.Role;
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
            // نقش اصلی ردیف تکمیلی نمی‌خواهد؛ اگر قبلاً به‌عنوان تکمیلی ثبت شده، پاکش می‌کنیم.
            UserRoleWriter.Drop(_db, user, role);
            if (user.SecondRole == role) UserRoleWriter.Clear(user);
            await _audit.LogAsync("role.change_primary", user.Id, null, approvedByName, oldRole, role,
                "تأیید درخواست عضویت");
        }
        else
        {
            user.ApprovalStatus = RoleNames.Rejected;
        }

        user.ApprovedBy = approvedByName;
        user.ApprovedAt = DateTime.UtcNow;
        user.UpdatedAt = DateTime.UtcNow;
        await _audit.LogAsync(approved ? "user.approve" : "user.reject", user.Id, null, approvedByName,
            null, user.ApprovalStatus, "تأیید/رد حساب هنگام ورود");
        await _db.SaveChangesAsync();
        return ToDto(user);
    }

    public async Task<List<AuthUserDto>> GetPendingSecondRoleRequestsAsync()
    {
        var users = await UsersWithRoles()
            .Where(u => u.SecondRoleStatus == RoleNames.Pending || u.Roles.Any(r => r.Status == RoleNames.Pending))
            .OrderByDescending(u => u.SecondRoleRequestedAt)
            .ToListAsync();
        return users.Select(ToDto).ToList();
    }

    /// <summary>کاربر می‌تواند برای خود هر نقش تکمیلی درخواست بدهد (تأیید با مدیر).</summary>
    public async Task<AuthUserDto> RequestSecondRoleAsync(int userId, RequestSecondRoleRequest request)
    {
        var user = await UsersWithRoles().FirstOrDefaultAsync(u => u.Id == userId)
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
        var row = user.Roles.FirstOrDefault(r => r.Role == requested);
        if (row?.Status == RoleNames.Pending)
        {
            throw new InvalidOperationException("درخواست شما برای این نقش قبلاً ثبت شده و در انتظار تأیید است.");
        }
        if (row?.Status == RoleNames.Approved)
        {
            throw new InvalidOperationException("این نقش از پیش برای شما فعال است.");
        }

        // اگر نقش به شعبه نیاز دارد، شعبه هم باید مشخص باشد (یا از قبل، یا در همین درخواست).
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

        UserRoleWriter.Set(user, requested, RoleNames.Pending, user.Name);
        await _audit.LogAsync("role.request", user.Id, user.Id, user.Name, null, requested, "درخواست کاربر");
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return ToDto(user);
    }

    public async Task<AuthUserDto> ReviewSecondRoleAsync(int userId, bool approved, string approvedByName, string? role = null)
    {
        var user = await UsersWithRoles().FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new KeyNotFoundException("User not found");

        // اگر نقش مشخص نشده باشد، همان درخواست در ستون قدیمی («نقش دوم») مراد است.
        var target = string.IsNullOrWhiteSpace(role)
            ? user.Roles.FirstOrDefault(r => r.Status == RoleNames.Pending)?.Role ?? user.SecondRole
            : role!.Trim();

        var pending = user.Roles.Any(r => r.Role == target && r.Status == RoleNames.Pending)
            || (user.SecondRole == target && user.SecondRoleStatus == RoleNames.Pending);
        if (string.IsNullOrWhiteSpace(target) || !pending)
        {
            throw new InvalidOperationException("درخواست نقش دومی در انتظار تأیید نیست.");
        }
        if (approved && RoleNames.RequiresBranchFor(target) && !user.BranchId.HasValue)
        {
            throw new InvalidOperationException(
                $"نقش «{RoleNames.Label(target)}» نیازمند شعبه است؛ پیش از تأیید، شعبۀ این فرد را تعیین کنید.");
        }

        var oldStatus = UserRoleWriter.Set(user, target!, approved ? RoleNames.Approved : RoleNames.Rejected, approvedByName);
        await _audit.LogAsync(approved ? "role.grant" : "role.reject", user.Id, null, approvedByName,
            $"{target}:{oldStatus ?? "pending"}", $"{target}:{(approved ? RoleNames.Approved : RoleNames.Rejected)}",
            "بررسی درخواست نقش");
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return ToDto(user);
    }

    /// <summary>
    /// سوییچ نقش در همان نشست: به‌جای خروج/ورود، توکن تازهٔ تک‌claimی صادر می‌شود.
    /// چون همهٔ گاردها از claimها می‌خوانند، دسترسی نقش‌های دیگر در سرور بسته می‌شود.
    /// نقش خالی = بازگشت به نشست کامل (همۀ نقش‌ها).
    /// </summary>
    public async Task<LocalLoginResponse> SwitchRoleAsync(int userId, string? role, string? actorName = null, string? fromRole = null)
    {
        var user = await UsersWithRoles().FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new KeyNotFoundException("User not found");
        if (!user.Active)
            throw new InvalidOperationException("حساب شما غیرفعال شده است.");

        var target = role?.Trim() ?? string.Empty;
        var token = target.Length == 0
            ? _tokenService.CreateToken(user)
            : _tokenService.CreateTokenForRole(user, target);

        await _audit.LogAsync("auth.switch_role", user.Id, user.Id, actorName ?? user.Name,
            string.IsNullOrWhiteSpace(fromRole) ? "(full)" : fromRole,
            target.Length == 0 ? "(full)" : target, "سوییچ نقش بدون خروج از حساب");
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return new LocalLoginResponse(token, ToDto(user));
    }

    public async Task ChangePasswordAsync(int userId, string oldPassword, string newPassword)
    {
        var user = await _db.Users.FindAsync(userId)
            ?? throw new KeyNotFoundException("User not found");
        if (user.PasswordHash is null)
        {
            throw new InvalidOperationException(
                "این حساب از طریق نهضت‌پلس وارد می‌شود و رمز جداگانه ندارد؛ رمز خود را در همان سامانه تغییر دهید.");
        }
        if (!PasswordHasher.Verify(oldPassword, user.PasswordHash))
        {
            throw new InvalidOperationException("رمز عبور فعلی نادرست است.");
        }
        user.PasswordHash = PasswordHasher.Hash(newPassword);
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
    }

    public async Task<AuthUserDto?> FindByIdAsync(int id)
    {
        var user = await UsersWithRoles().FirstOrDefaultAsync(u => u.Id == id);
        return user is null ? null : ToDto(user);
    }

    public async Task<MorabbiUser?> FindByPhoneAsync(string phone)
    {
        var candidates = PhoneNormalizer.PhoneLookupCandidates(phone);
        if (candidates.Length == 0) return null;

        var user = await UsersWithRoles().FirstOrDefaultAsync(u => candidates.Contains(u.Phone));
        if (user is not null) return user;

        // رکوردهای قدیمیِ نرمال‌نشده (ارقام فارسی/جداکننده‌دار) — مقایسه در حافظه.
        var normalized = PhoneNormalizer.NormalizeMobile(phone);
        if (normalized is null) return null;
        var phones = await _db.Users.Select(u => new { u.Id, u.Phone }).ToListAsync();
        var match = phones.FirstOrDefault(p => PhoneNormalizer.NormalizeMobile(p.Phone) == normalized);
        return match is null ? null : await UsersWithRoles().FirstOrDefaultAsync(u => u.Id == match.Id);
    }

    public async Task<MorabbiUser?> FindByOidcSubjectAsync(string subject)
    {
        return await UsersWithRoles().FirstOrDefaultAsync(u => u.OidcSubject == subject);
    }

    public async Task<MorabbiUser?> FindByNationalIdAsync(string nationalId)
    {
        return await _db.Users.FirstOrDefaultAsync(u => u.NationalId == nationalId);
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

    public async Task<LocalLoginResponse> OidcLoginAsync(OidcUserProfile profile)
    {
        var subject = profile.Subject?.Trim();
        if (string.IsNullOrWhiteSpace(subject))
            throw new InvalidOperationException("هیت بازگشتی از سرویس احراز هویت نامعتبر است.");

        // طبق قرارداد otuh2 (D3): sub = کد ملی. فقط وقتی معتبر به نظر برسد به‌عنوان کد ملی استفاده می‌شود.
        var nationalId = subject is { Length: >= 8 and <= 10 } && subject.All(char.IsDigit) ? subject : null;
        var phone = string.IsNullOrWhiteSpace(profile.Phone) ? null : profile.Phone!.Trim();

        var user = await UsersWithRoles().FirstOrDefaultAsync(u => u.OidcSubject == subject);
        if (user is null && nationalId is not null)
            user = await UsersWithRoles().FirstOrDefaultAsync(u => u.NationalId == nationalId);
        if (user is null && phone is not null)
            user = await UsersWithRoles().FirstOrDefaultAsync(u => u.Phone == phone);

        if (user is not null)
        {
            // پیوند یک‌بارهٔ هویت با حساب موجود؛ نقش محلی بازنویسی نمی‌شود
            // (تأیید نقش/نقش دوم در مورابی توسط مدیر انجام می‌شود و منبع حقیقت دیتابیس است).
            if (string.IsNullOrEmpty(user.OidcSubject)) user.OidcSubject = subject;
            if (nationalId is not null && string.IsNullOrEmpty(user.NationalId) &&
                !await _db.Users.AnyAsync(u => u.NationalId == nationalId && u.Id != user.Id))
            {
                user.NationalId = nationalId;
            }
        }
        else
        {
            var knownRole = profile.Role is not null && RoleNames.All.Contains(profile.Role)
                ? profile.Role : RoleNames.Coach;
            // یکتایی Phone (ایندکس بدون filter): هرگز رشتهٔ خالی نوشته نمی‌شود؛
            // در نبود claim تلفن، شناسهٔ پایدار «oidc-{sub}» جایگزین می‌شود.
            var phoneForRow = phone ?? $"oidc-{subject}";
            if (nationalId is not null && await _db.Users.AnyAsync(u => u.NationalId == nationalId))
                nationalId = null; // کد ملی قبلاً با حساب دیگری پیوند خورده — رکورد جدید تکراری نسازد
            user = new MorabbiUser
            {
                Name = string.IsNullOrWhiteSpace(profile.Name) ? phoneForRow : profile.Name!.Trim(),
                Phone = phoneForRow,
                NationalId = nationalId,
                OidcSubject = subject,
                Role = knownRole,
                // کاربر در IdP متمرکز احراز هویت شده؛ تأیید محلی لازم نیست.
                ApprovalStatus = RoleNames.Approved,
                Active = true
            };
            _db.Users.Add(user);
        }

        if (!user.Active)
            throw new InvalidOperationException("حساب شما غیرفعال شده است؛ با مدیر سامانه تماس بگیرید.");
        if (user.ApprovalStatus == RoleNames.Rejected)
            throw new InvalidOperationException("درخواست شما رد شده است؛ با مدیر شعبه تماس بگیرید.");
        if (user.ApprovalStatus == RoleNames.Pending)
            throw new InvalidOperationException("حساب شما هنوز در انتظار تأیید مدیر است.");

        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return new LocalLoginResponse(_tokenService.CreateToken(user), ToDto(user));
    }

    private static AuthUserDto ToDto(MorabbiUser u)
    {
        var branchIds = new List<int>();
        if (u.BranchId is { } primary) branchIds.Add(primary);
        foreach (var ub in u.UserBranches)
        {
            if (!branchIds.Contains(ub.BranchId)) branchIds.Add(ub.BranchId);
        }
        return new AuthUserDto(
            u.Id, u.Name, u.Phone, u.NationalId, u.Role,
            u.BranchId, u.MaktabId, u.ApprovalStatus, u.TotalPoints, u.RecognitionsCount,
            u.TrainingLoop, u.RequestedRole, u.SecondRole, u.SecondRoleStatus, u.Branch?.Name,
            UserRoleWriter.Items(u),
            u.Gender,
            branchIds.Count > 0 ? branchIds.ToArray() : null
        )
        {
            AllRoles = u.ActiveRoles(),
            HasLocalPassword = u.PasswordHash is not null
        };
    }
}
