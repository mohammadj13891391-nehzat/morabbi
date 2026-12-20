using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Helpers;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using EducationalPlatform.Morabbi.Infrastructure.Security;
using EducationalPlatform.Morabbi.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace EducationalPlatform.Morabbi.Tests;

/// <summary>
/// باگ گزارش‌شدهٔ ورود: «رمز یا شماره اشتباه است» برای ارقام فارسی، شمارهٔ بدون صفر،
/// و حساب‌های در انتظار تأیید. (بازخورد #۲ و #۶ سرور)
/// </summary>
public class LoginPhoneTests : IDisposable
{
    private readonly AppDbContext _db;
    private readonly MorabbiUserService _users;

    public LoginPhoneTests()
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

    private async Task<MorabbiUser> SeedUserAsync(string phone, string approval = RoleNames.Approved,
        bool active = true)
    {
        var user = new MorabbiUser
        {
            Name = "کاربر تست",
            Phone = phone,
            Role = RoleNames.Coach,
            RequestedRole = RoleNames.Coach,
            ApprovalStatus = approval,
            Active = active,
            PasswordHash = PasswordHasher.Hash("password123")
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        return user;
    }

    // ===== PhoneNormalizer =====

    [Theory]
    [InlineData("09121110001", "09121110001")]
    [InlineData("۰۹۱۲۱۱۱۰۰۰۱", "09121110001")]   // ارقام فارسی
    [InlineData("٠٩١٢١١١٠٠٠١", "09121110001")]   // ارقام عربی
    [InlineData("9121110001", "09121110001")]    // بدون صفر اول
    [InlineData("+989121110001", "09121110001")] // پیشوند بین‌المللی
    [InlineData("۰۰۹۸۹۱۲۱۱۱۰۰۰۱", "09121110001")]
    [InlineData(" 0912-111-00-01 ", "09121110001")]
    [InlineData("", null)]
    [InlineData("abc", null)]
    public void NormalizeMobile_Variants(string input, string? expected)
    {
        Assert.Equal(expected, PhoneNormalizer.NormalizeMobile(input));
    }

    // ===== ورود با واریانت‌های تلفن =====

    [Theory]
    [InlineData("۰۹۱۲۱۱۱۰۰۰۱")]  // کاربر فارسی‌نویس
    [InlineData("9121110001")]    // بدون صفر
    [InlineData("+989121110001")] // پیشوند کشوری
    [InlineData("0912 111 0001")] // جداکننده
    public async Task LocalLoginAsync_FindsUser_RegardlessOfInputFormat(string typed)
    {
        await SeedUserAsync("09121110001");
        var result = await _users.LocalLoginAsync(typed, "password123");
        Assert.NotNull(result);
        Assert.Equal("09121110001", result!.User.Phone);
    }

    [Fact]
    public async Task LocalLoginAsync_FindsLegacyUser_WithPersianDigitsInDb()
    {
        // رکورد قدیمی که با ارقام فارسی ذخیره شده
        await SeedUserAsync("۰۹۱۲۱۱۱۰۰۰۲");
        var result = await _users.LocalLoginAsync("09121110002", "password123");
        Assert.NotNull(result);
    }

    [Fact]
    public async Task LocalLoginAsync_WrongPassword_ReturnsNull()
    {
        await SeedUserAsync("09121110003");
        Assert.Null(await _users.LocalLoginAsync("09121110003", "wrong"));
    }

    // ===== پیام‌های تفکیکی وضعیت حساب =====

    [Fact]
    public async Task LocalLoginAsync_PendingUser_SaysAwaitingApproval()
    {
        await SeedUserAsync("09121110004", approval: RoleNames.Pending);
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.LocalLoginAsync("09121110004", "password123"));
        Assert.Contains("انتظار تأیید", ex.Message);
    }

    [Fact]
    public async Task LocalLoginAsync_RejectedUser_SaysRejected()
    {
        await SeedUserAsync("09121110005", approval: RoleNames.Rejected);
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.LocalLoginAsync("09121110005", "password123"));
        Assert.Contains("رد شده", ex.Message);
    }

    [Fact]
    public async Task LocalLoginAsync_InactiveUser_SaysDisabled()
    {
        await SeedUserAsync("09121110006", active: false);
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.LocalLoginAsync("09121110006", "password123"));
        Assert.Contains("غیرفعال", ex.Message);
    }

    [Fact]
    public async Task LocalLoginAsync_PendingUser_WrongPassword_StillGenericNull()
    {
        // نباید وضعیت حساب قبل از صحت رمز لو برود
        await SeedUserAsync("09121110007", approval: RoleNames.Pending);
        Assert.Null(await _users.LocalLoginAsync("09121110007", "wrong"));
    }

    // ===== ثبت‌نام نرمال‌شده =====

    [Fact]
    public async Task RegisterAsync_PersianDigits_StoredNormalized()
    {
        var dto = await _users.RegisterAsync(new RegisterRequest(
            "۰۹۱۲۱۱۱۰۰۰۸", "شخص", null, "password123", RoleNames.Evaluator, null, null));
        Assert.Equal("09121110008", dto.Phone);
    }

    [Fact]
    public async Task RegisterAsync_SameNumberDifferentFormat_Conflicts()
    {
        await _users.RegisterAsync(new RegisterRequest(
            "09121110009", "اول", null, "password123", RoleNames.Evaluator, null, null));
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.RegisterAsync(new RegisterRequest(
                "۹۱۲۱۱۱۰۰۰۹", "دوم", null, "password123", RoleNames.Evaluator, null, null)));
        Assert.Contains("قبلاً ثبت", ex.Message);
    }

    [Fact]
    public async Task RegisterAsync_InvalidPhone_Throws()
    {
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.RegisterAsync(new RegisterRequest(
                "12345", "شخص", null, "password123", RoleNames.Evaluator, null, null)));
    }
}
