using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Extensions;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;

namespace EducationalPlatform.Morabbi.Infrastructure.Security;

public class TokenService : ITokenService
{
    private readonly SymmetricSecurityKey _key;
    private readonly string _issuer;
    private readonly string _audience;
    private readonly int _lifetimeMinutes;

    public TokenService(IConfiguration configuration)
    {
        var localAuth = configuration.GetSection("LocalAuth");
        var secret = localAuth["Secret"]
            ?? Environment.GetEnvironmentVariable("MORABBI_LOCAL_AUTH_SECRET")
            ?? throw new InvalidOperationException("LocalAuth:Secret (or MORABBI_LOCAL_AUTH_SECRET env var) is required");
        _issuer = localAuth["Issuer"] ?? "http://localhost:3010";
        _audience = localAuth["Audience"] ?? _issuer;
        _lifetimeMinutes = int.TryParse(localAuth["TokenLifetimeMinutes"], out var minutes) ? minutes : 60;
        _key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
    }

    /// <summary>نشست کامل: یک claim «role» به ازای هر نقش فعال (رفتار پیش‌فرض ورود).</summary>
    public string CreateToken(MorabbiUser user) => Build(user, user.ActiveRoles(), scoped: false);

    /// <summary>
    /// نشست محدود به یک نقش (سوییچ). چون همهٔ گاردها ([Authorize(Roles=…)]، HasRole، CurrentRole)
    /// از همین claimها می‌خوانند، دسترسی نقش‌های دیگر در سرور عملاً قفل می‌شود — نه فقط پنهان در UI.
    /// </summary>
    public string CreateTokenForRole(MorabbiUser user, string role)
    {
        var allowed = user.ActiveRoles();
        if (!allowed.Contains(role))
        {
            throw new InvalidOperationException("نقش انتخابی از نقش‌های فعال شما نیست.");
        }
        return Build(user, new[] { role }, scoped: true);
    }

    private string Build(MorabbiUser user, IEnumerable<string> roles, bool scoped)
    {
        var now = DateTimeOffset.UtcNow;
        var claims = new List<Claim>
        {
            new Claim("sub", user.OidcSubject ?? user.Phone),
            new Claim("userId", user.Id.ToString())
        };
        foreach (var role in roles.Distinct())
        {
            claims.Add(new Claim("role", role));
        }
        claims.Add(new Claim("exp", (now.ToUnixTimeSeconds() + _lifetimeMinutes * 60L).ToString(), ClaimValueTypes.Integer64));
        claims.Add(new Claim("iat", now.ToUnixTimeSeconds().ToString(), ClaimValueTypes.Integer64));
        if (user.BranchId.HasValue) claims.Add(new Claim("branchId", user.BranchId.Value.ToString()));
        // شعبه‌های مؤثر (اصلی + اضافی) — مسئول شعبه/مدیر اجرایی می‌توانند چند شعبه داشته باشند.
        var branchIds = new List<int>();
        if (user.BranchId.HasValue) branchIds.Add(user.BranchId.Value);
        if (user.UserBranches is not null)
        {
            foreach (var ub in user.UserBranches)
            {
                if (ub is not null && ub.BranchId > 0 && !branchIds.Contains(ub.BranchId))
                {
                    branchIds.Add(ub.BranchId);
                }
            }
        }
        if (branchIds.Count > 0) claims.Add(new Claim("branchIds", string.Join(",", branchIds)));
        // علامت «نشست تک‌نقشی» — برای نمایش بنر سوییچ در فرانت (دسترسی واقعی به claimها بستگی دارد).
        if (scoped) claims.Add(new Claim("scoped", "1"));

        var token = new JwtSecurityToken(
            issuer: _issuer,
            audience: _audience,
            claims: claims,
            expires: now.UtcDateTime.AddMinutes(_lifetimeMinutes),
            signingCredentials: new SigningCredentials(_key, SecurityAlgorithms.HmacSha256));

        token.Header["typ"] = "at+jwt";
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
