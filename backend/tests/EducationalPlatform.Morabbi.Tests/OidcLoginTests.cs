using System.IdentityModel.Tokens.Jwt;
using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using EducationalPlatform.Morabbi.Infrastructure.Security;
using EducationalPlatform.Morabbi.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace EducationalPlatform.Morabbi.Tests;

/// <summary>
/// ورود SSO (مدل BFF): OidcLoginAsync — کشف/پیوند/ساخت حساب از claimهای otuh2.
/// نکات پوشش‌داده‌شده: نبود claim تلفن (ایندکس یکتای Phone)، لینک حساب تلفنی موجود،
/// عدم بازنویسی نقش محلی، و وضعیت‌های pending/rejected/inactive.
/// </summary>
public class OidcLoginTests : IDisposable
{
    private readonly AppDbContext _db;
    private readonly MorabbiUserService _users;

    public OidcLoginTests()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        _db = new AppDbContext(options);

        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["LocalAuth:Secret"] = "test-secret-test-secret-test-secret-123",
            ["LocalAuth:Issuer"] = "http://localhost:3010",
            ["LocalAuth:Audience"] = "http://localhost:3010",
            ["LocalAuth:TokenLifetimeMinutes"] = "60"
        }).Build();

        _users = new MorabbiUserService(_db, new TokenService(config), new AuditService(_db));
    }

    public void Dispose()
    {
        _db.Database.EnsureDeleted();
        _db.Dispose();
    }

    private async Task<MorabbiUser> SeedUserAsync(string phone, string role = RoleNames.Coach,
        string approval = RoleNames.Approved, string? nationalId = null, bool active = true,
        string? oidcSubject = null)
    {
        var user = new MorabbiUser
        {
            Name = "کاربر " + phone,
            Phone = phone,
            NationalId = nationalId,
            Role = role,
            ApprovalStatus = approval,
            Active = active,
            OidcSubject = oidcSubject,
            PasswordHash = "x"
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        return user;
    }

    [Fact]
    public async Task NewUser_WithoutPhoneClaim_IsCreatedWithOidcPlaceholder_NotEmptyPhone()
    {
        // otuh2 «۱.۶»: کاربر بدون تلفن اصلاً claim phone_number ندارد.
        var result = await _users.OidcLoginAsync(new OidcUserProfile(
            Subject: "0012345678", Name: "علی رضایی", Phone: null, Role: RoleNames.Coach));

        var user = await _db.Users.SingleAsync(u => u.OidcSubject == "0012345678");
        Assert.Equal("oidc-0012345678", user.Phone); // هرگز رشتهٔ خالی → نقض یکتایی
        Assert.Equal("0012345678", user.NationalId);
        Assert.Equal("علی رضایی", user.Name);
        Assert.Equal(RoleNames.Approved, user.ApprovalStatus);
        Assert.False(string.IsNullOrEmpty(result.Token));
        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(result.Token);
        Assert.Equal("0012345678", jwt.Subject); // sub = OidcSubject
    }

    [Fact]
    public async Task TwoUsers_WithoutPhoneClaim_DoNotCollideOnUniquePhone()
    {
        await _users.OidcLoginAsync(new OidcUserProfile("1111111111", null, null, RoleNames.Coach));
        await _users.OidcLoginAsync(new OidcUserProfile("2222222222", null, null, RoleNames.Coach));
        Assert.Equal(2, await _db.Users.CountAsync());
        var phones = await _db.Users.Select(u => u.Phone).ToListAsync();
        Assert.Equal(phones.Count, phones.Distinct().Count());
    }

    [Fact]
    public async Task ExistingPhoneAccount_IsLinked_NotDuplicated()
    {
        var existing = await SeedUserAsync("09121110000", role: RoleNames.BranchManager);

        var result = await _users.OidcLoginAsync(new OidcUserProfile(
            Subject: "3333333333", Name: "مدیر", Phone: "09121110000", Role: RoleNames.Coach));

        Assert.Equal(existing.Id, result.User.Id);
        var user = await _db.Users.FindAsync(existing.Id);
        Assert.Equal("3333333333", user!.OidcSubject);
        Assert.Equal("3333333333", user.NationalId);
        // نقش محلی بازنویسی نمی‌شود: منبع حقیقت، تنظیم مدیر در مورابی است.
        Assert.Equal(RoleNames.BranchManager, user.Role);
        Assert.Equal(1, await _db.Users.CountAsync());
    }

    [Fact]
    public async Task SameSubject_ReturnsSameAccount_EvenWithoutPhoneClaim()
    {
        var first = await _users.OidcLoginAsync(new OidcUserProfile("4444444444", "شخص", "09122220000", RoleNames.Coach));
        // ورود دوم با همان subject ولی بدون claim تلفن — باید همان حساب پیدا شود.
        var second = await _users.OidcLoginAsync(new OidcUserProfile("4444444444", null, null, null));
        Assert.Equal(first.User.Id, second.User.Id);
        Assert.Equal(1, await _db.Users.CountAsync());
    }

    [Fact]
    public async Task NationalId_OfExistingAccount_LinksInsteadOfCreatingSecond()
    {
        var existing = await SeedUserAsync("09123330000", nationalId: "5555555555");
        // sub = کد ملی؛ حسابی همین کد ملی را دارد ⇒ باید همان حساب لینک شود، نه حساب دوم.
        var result = await _users.OidcLoginAsync(new OidcUserProfile("5555555555", "دیگری", null, null));
        Assert.Equal(existing.Id, result.User.Id);
        var linked = await _db.Users.FindAsync(existing.Id);
        Assert.Equal("5555555555", linked!.OidcSubject);
        Assert.Equal(1, await _db.Users.CountAsync());
    }

    [Theory]
    [InlineData(RoleNames.Pending)]
    [InlineData(RoleNames.Rejected)]
    public async Task BlockedApprovalStatus_Throws(string approval)
    {
        await SeedUserAsync("09124440000", approval: approval);
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.OidcLoginAsync(new OidcUserProfile("6666666666", null, "09124440000", RoleNames.Coach)));
    }

    [Fact]
    public async Task InactiveAccount_Throws()
    {
        await SeedUserAsync("09125550000", active: false);
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.OidcLoginAsync(new OidcUserProfile("7777777777", null, "09125550000", RoleNames.Coach)));
    }

    [Fact]
    public async Task UnknownRole_FallsBackToCoach()
    {
        await _users.OidcLoginAsync(new OidcUserProfile("8888888888", null, null, "warlord"));
        var user = await _db.Users.SingleAsync(u => u.OidcSubject == "8888888888");
        Assert.Equal(RoleNames.Coach, user.Role);
    }

    [Fact]
    public async Task EmptySubject_Throws()
    {
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.OidcLoginAsync(new OidcUserProfile("  ", null, null, null)));
    }
}
