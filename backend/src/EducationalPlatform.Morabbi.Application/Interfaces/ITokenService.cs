using EducationalPlatform.Morabbi.Domain.Entities;

namespace EducationalPlatform.Morabbi.Application.Interfaces;

public interface ITokenService
{
    string CreateToken(MorabbiUser user);

    /// <summary>توکن تک‌claimی محدود به یک نقش (سوییچ نقش بدون خروج از حساب).</summary>
    string CreateTokenForRole(MorabbiUser user, string role);
}
