using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.DTOs;
using EducationalPlatform.Morabbi.Application.Interfaces;
using EducationalPlatform.Morabbi.Domain.Entities;
using EducationalPlatform.Morabbi.Infrastructure.Data;
using EducationalPlatform.Morabbi.Infrastructure.Security;
using EducationalPlatform.Morabbi.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using System.IdentityModel.Tokens.Jwt;

namespace EducationalPlatform.Morabbi.Tests;

/// <summary>
/// چندنقشی (نقش دوم با تأیید مدیر)، الزام شعبه، و ویرایش/حذف مشروط کاربران.
/// </summary>
public class UserRolesAdminTests : IDisposable
{
    private readonly AppDbContext _db;
    private readonly MorabbiUserService _users;
    private readonly UserAdminService _admin;

    public UserRolesAdminTests()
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

        _users = new MorabbiUserService(_db, new TokenService(config));
        _admin = new UserAdminService(_db);
    }

    public void Dispose()
    {
        _db.Database.EnsureDeleted();
        _db.Dispose();
    }

    private async Task<Branch> SeedBranchAsync(string name = "شعبهٔ test")
    {
        var branch = new Branch { Name = name, Code = "BR-" + Guid.NewGuid().ToString("N")[..8] };
        _db.Branches.Add(branch);
        await _db.SaveChangesAsync();
        return await _db.Branches.FirstAsync(b => b.Id == branch.Id);
    }

    private async Task<MorabbiUser> SeedUserAsync(string role = RoleNames.Coach, int? branchId = null,
        bool active = true, string approval = RoleNames.Approved)
    {
        var user = new MorabbiUser
        {
            Name = "کاربر " + Guid.NewGuid().ToString("N")[..6],
            Phone = "09" + Random.Shared.NextInt64(100000000, 999999999),
            Role = role,
            RequestedRole = role,
            BranchId = branchId,
            Active = active,
            ApprovalStatus = approval,
            PasswordHash = PasswordHasher.Hash("password123")
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        return await _db.Users.FirstAsync(u => u.Id == user.Id);
    }

    // ===== RoleNames =====

    [Fact]
    public void Highest_PicksMorePrivilegedRole_WhenSecondRoleApproved()
    {
        Assert.Equal(RoleNames.Evaluator, RoleNames.Highest(new[] { RoleNames.Coach, RoleNames.Evaluator }));
        Assert.Equal(RoleNames.Admin, RoleNames.Highest(new[] { RoleNames.Admin, RoleNames.Manager }));
        // مربی‌یار پایین‌تر از مربی است (یارِ مربی، نه جانشین او).
        Assert.Equal(RoleNames.Coach, RoleNames.Highest(new[] { RoleNames.CoachAssistant, RoleNames.Coach }));
    }

    [Fact]
    public void Highest_FallsBackToCoach_ForUnknownOrEmptyRoles()
    {
        Assert.Equal(RoleNames.Coach, RoleNames.Highest(Array.Empty<string>()));
        Assert.Equal(RoleNames.Coach, RoleNames.Highest(new[] { "not_a_role" }));
    }

    [Theory]
    [InlineData(RoleNames.Coach, true)]
    [InlineData(RoleNames.CoachAssistant, true)]
    [InlineData(RoleNames.InstructorAssistant, true)]
    [InlineData(RoleNames.BranchManager, true)]
    [InlineData(RoleNames.Evaluator, false)]
    [InlineData(RoleNames.Admin, false)]
    [InlineData(null, false)]
    public void RequiresBranchFor_MatchesPolicy(string? role, bool expected)
    {
        Assert.Equal(expected, RoleNames.RequiresBranchFor(role));
    }

    [Fact]
    public void ActiveRoles_IgnoreSecondRole_UntilApproved()
    {
        Assert.Equal(new[] { RoleNames.Coach },
            RoleNames.ActiveRoles(RoleNames.Coach, RoleNames.Evaluator, RoleNames.Pending));
        Assert.Contains(RoleNames.Evaluator,
            RoleNames.ActiveRoles(RoleNames.Coach, RoleNames.Evaluator, RoleNames.Approved));
        Assert.DoesNotContain(RoleNames.Evaluator,
            RoleNames.ActiveRoles(RoleNames.Coach, RoleNames.Evaluator, RoleNames.Rejected));
    }

    [Fact]
    public void Effective_PrefersApprovedSecondRole_WithHigherPrivilege()
    {
        Assert.Equal(RoleNames.Evaluator,
            RoleNames.Effective(RoleNames.Coach, RoleNames.Evaluator, RoleNames.Approved));
        Assert.Equal(RoleNames.Coach,
            RoleNames.Effective(RoleNames.Coach, RoleNames.CoachAssistant, RoleNames.Approved));
        // نقش دوم ردشده → نقش اصلی ملاک است.
        Assert.Equal(RoleNames.Coach,
            RoleNames.Effective(RoleNames.Coach, RoleNames.Manager, RoleNames.Rejected));
    }

    [Fact]
    public void CoachAssistant_HasPersianLabel()
    {
        Assert.Equal("مربی یار", RoleNames.Label(RoleNames.CoachAssistant));
        Assert.Equal("دستیار مربی", RoleNames.Label(RoleNames.InstructorAssistant));
    }

    [Fact]
    public void QuranOfficerRoles_AreKnownStaff_WithoutBranchRequirement()
    {
        var roles = new[] { RoleNames.QuranOfficer, RoleNames.QuranOfficerBrothers, RoleNames.QuranOfficerSisters };

        foreach (var role in roles)
        {
            Assert.True(RoleNames.IsKnown(role));
            Assert.Contains(role, RoleNames.Staff);
            Assert.False(RoleNames.RequiresBranchFor(role));
            Assert.Contains(role, RoleNames.StaffRoles.Split(','));
        }

        Assert.Equal("مسئول قرآن", RoleNames.Label(RoleNames.QuranOfficer));
        Assert.Equal("مسئول قرآن برادران", RoleNames.Label(RoleNames.QuranOfficerBrothers));
        Assert.Equal("مسئول قرآن خواهران", RoleNames.Label(RoleNames.QuranOfficerSisters));
    }

    [Fact]
    public void QuranOfficerRolesoups_OutRankCoaches_ButNotManagers()
    {
        // مسئول قرآن «استادی» است: بالاتر از مربی، پایین‌تر از مدیر/ارزیاب.
        Assert.Equal(RoleNames.QuranOfficer,
            RoleNames.Effective(RoleNames.Coach, RoleNames.QuranOfficer, RoleNames.Approved));
        Assert.Equal(RoleNames.Manager, RoleNames.Highest(new[] { RoleNames.QuranOfficer, RoleNames.Manager }));
        Assert.Equal(RoleNames.QuranOfficerBrothers,
            RoleNames.Highest(new[] { RoleNames.Coach, RoleNames.QuranOfficerBrothers }));
        // نقش دومِ تأییدنشده اثری ندارد.
        Assert.Equal(RoleNames.Coach,
            RoleNames.Effective(RoleNames.Coach, RoleNames.QuranOfficerSisters, RoleNames.Pending));
    }

    // ===== Token claims =====

    [Fact]
    public void CreateToken_EmitsOneRoleClaimPerActiveRole()
    {
        var user = new MorabbiUser
        {
            Name = "مربی ارزیاب",
            Phone = "09120000099",
            Role = RoleNames.Coach,
            SecondRole = RoleNames.Evaluator,
            SecondRoleStatus = RoleNames.Approved,
            ApprovalStatus = RoleNames.Approved
        };

        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["LocalAuth:Secret"] = "test-secret-test-secret-test-secret-123"
        }).Build();

        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(new TokenService(config).CreateToken(user));
        var roles = jwt.Claims.Where(c => c.Type == "role").Select(c => c.Value).ToArray();

        Assert.Contains(RoleNames.Coach, roles);
        Assert.Contains(RoleNames.Evaluator, roles);
    }

    // ===== ثبت‌نام و الزام شعبه =====

    [Theory]
    [InlineData(RoleNames.Coach)]
    [InlineData(RoleNames.CoachAssistant)]
    [InlineData(RoleNames.InstructorAssistant)]
    [InlineData(RoleNames.BranchManager)]
    public async Task RegisterAsync_RoleRequiringBranchWithoutBranch_Throws(string role)
    {
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.RegisterAsync(new RegisterRequest("09121110001", "شخص", null, "password123", role, null, null)));
        Assert.Contains("شعبه", ex.Message);
        Assert.False(await _db.Users.AnyAsync(u => u.Phone == "09121110001"));
    }

    [Fact]
    public async Task RegisterAsync_CoachAssistantWithBranch_IsCreatedAsPending()
    {
        var branch = await SeedBranchAsync();
        var dto = await _users.RegisterAsync(new RegisterRequest(
            "09121110002", "مربی یار تازه", null, "password123", RoleNames.CoachAssistant, branch.Id, null));

        Assert.Equal(RoleNames.CoachAssistant, dto.Role);
        Assert.Equal(RoleNames.Pending, dto.ApprovalStatus);
        Assert.Equal(branch.Id, dto.BranchId);
        // حساب تأییدنشده نباید دسترسی نقش دوم داشته باشد (نقش دوم ندارد هم).
        Assert.Null(dto.SecondRole);
    }

    [Fact]
    public async Task RegisterAsync_EvaluatorWithoutBranch_IsAllowed()
    {
        var dto = await _users.RegisterAsync(new RegisterRequest(
            "09121110003", "ارزیاب", null, "password123", RoleNames.Evaluator, null, null));
        Assert.Equal(RoleNames.Evaluator, dto.Role);
    }

    [Fact]
    public async Task RegisterAsync_UnknownRole_FallsBackToCoach_AndStillNeedsBranch()
    {
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.RegisterAsync(new RegisterRequest("09121110004", "ناشناس", null, "password123", "wizard", null, null)));
    }

    [Fact]
    public async Task RegisterAsync_BranchIdNotInDb_Throws()
    {
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.RegisterAsync(new RegisterRequest("09121110005", "شخص", null, "password123", RoleNames.Coach, 4242, null)));
        Assert.Contains("وجود ندارد", ex.Message);
    }

    // ===== تأیید حساب =====

    [Fact]
    public async Task ApproveUserAsync_BlocksWhenRequestedRoleHasNoBranch()
    {
        var user = await SeedUserAsync(RoleNames.Pending, approval: RoleNames.Pending);
        user.Role = RoleNames.Coach;
        user.RequestedRole = RoleNames.BranchManager;
        user.BranchId = null;
        await _db.SaveChangesAsync();

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.ApproveUserAsync(user.Id, true, "مدیر"));
        Assert.Contains("شعبه", ex.Message);

        var fresh = await _db.Users.FirstAsync(u => u.Id == user.Id);
        Assert.Equal(RoleNames.Pending, fresh.ApprovalStatus);
    }

    [Fact]
    public async Task ApproveUserAsync_WithBranch_ApprovesRequestedRole()
    {
        var branch = await SeedBranchAsync();
        var user = await SeedUserAsync(RoleNames.Coach, branch.Id, approval: RoleNames.Pending);
        user.RequestedRole = RoleNames.CoachAssistant;
        await _db.SaveChangesAsync();

        var dto = await _users.ApproveUserAsync(user.Id, true, "مدیر");
        Assert.Equal(RoleNames.Approved, dto.ApprovalStatus);
        Assert.Equal(RoleNames.CoachAssistant, dto.Role);
    }

    [Fact]
    public async Task LocalLoginAsync_RejectsInactiveUser()
    {
        var user = await SeedUserAsync(active: false);
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.LocalLoginAsync(user.Phone, "password123"));
        Assert.Contains("غیرفعال", ex.Message);
    }

    // ===== نقش دوم =====

    [Fact]
    public async Task RequestSecondRoleAsync_SameAsPrimaryRole_Throws()
    {
        var user = await SeedUserAsync(RoleNames.Coach, (await SeedBranchAsync()).Id);
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.RequestSecondRoleAsync(user.Id, new RequestSecondRoleRequest(RoleNames.Coach, null, null)));
        Assert.Contains("نقش اصلی", ex.Message);
    }

    [Fact]
    public async Task RequestSecondRoleAsync_BranchRoleWithoutBranch_Throws()
    {
        var user = await SeedUserAsync(RoleNames.Coach); // بدون شعبه
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.RequestSecondRoleAsync(user.Id, new RequestSecondRoleRequest(RoleNames.BranchManager, null, null)));
    }

    [Fact]
    public async Task RequestSecondRoleAsync_StaysPending_UntilManagerApproves()
    {
        var user = await SeedUserAsync(RoleNames.Coach, (await SeedBranchAsync()).Id);
        var dto = await _users.RequestSecondRoleAsync(user.Id, new RequestSecondRoleRequest(RoleNames.Evaluator, null, "کمک در ارزیابی"));

        Assert.Equal(RoleNames.Evaluator, dto.SecondRole);
        Assert.Equal(RoleNames.Pending, dto.SecondRoleStatus);
        // نقش دوم تأییدنشده نباید دسترسی بدهد.
        Assert.DoesNotContain(RoleNames.Evaluator, dto.Roles);

        var pending = await _users.GetPendingSecondRoleRequestsAsync();
        Assert.Contains(pending, u => u.Id == user.Id);

        var reviewed = await _users.ReviewSecondRoleAsync(user.Id, true, "مدیر");
        Assert.Equal(RoleNames.Approved, reviewed.SecondRoleStatus);
        Assert.Contains(RoleNames.Evaluator, reviewed.Roles);
    }

    [Fact]
    public async Task ReviewSecondRoleAsync_RejectsApproval_WhenBranchMissing()
    {
        var user = await SeedUserAsync(RoleNames.Coach);
        user.SecondRole = RoleNames.BranchManager;
        user.SecondRoleStatus = RoleNames.Pending;
        await _db.SaveChangesAsync();

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.ReviewSecondRoleAsync(user.Id, true, "مدیر"));
        Assert.Contains("شعبه", ex.Message);
    }

    [Fact]
    public async Task RequestSecondRoleAsync_DuplicatePendingRequest_Throws()
    {
        var user = await SeedUserAsync(RoleNames.Coach, (await SeedBranchAsync()).Id);
        await _users.RequestSecondRoleAsync(user.Id, new RequestSecondRoleRequest(RoleNames.Evaluator, null, null));

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.RequestSecondRoleAsync(user.Id, new RequestSecondRoleRequest(RoleNames.Evaluator, null, null)));
        Assert.Contains("انتظار تأیید", ex.Message);
    }

    // ===== مدیریت کاربران (فهرست/ویرایش/حذف) =====

    [Fact]
    public async Task ListAsync_Counters_AreGlobalAndFiltersApply()
    {
        var branch = await SeedBranchAsync();
        await SeedUserAsync(RoleNames.Coach, branchId: null, approval: RoleNames.Pending);   // pending + بدون شعبه
        await SeedUserAsync(RoleNames.Coach, branch.Id);                                      // ok
        await SeedUserAsync(RoleNames.Manager, branch.Id, active: false);                     // inactive

        var res = await _admin.ListAsync(new UserListQuery(null, null, null, null));
        Assert.Equal(3, res.Total);
        Assert.Equal(1, res.PendingCount);
        Assert.Equal(1, res.InactiveCount);
        Assert.Equal(1, res.MissingBranchCount);

        var onlyNoBranch = await _admin.ListAsync(new UserListQuery(null, null, null, null, OnlyMissingBranch: true));
        Assert.Single(onlyNoBranch.Items);

        var coachRole = await _admin.ListAsync(new UserListQuery(null, RoleNames.Coach, null, null));
        Assert.Equal(2, coachRole.Total);
    }

    [Fact]
    public async Task ListAsync_FindsUsers_ByApprovedSecondRole()
    {
        var user = await SeedUserAsync(RoleNames.Coach, (await SeedBranchAsync()).Id);
        user.SecondRole = RoleNames.Evaluator;
        user.SecondRoleStatus = RoleNames.Approved;
        await _db.SaveChangesAsync();

        var res = await _admin.ListAsync(new UserListQuery(null, RoleNames.Evaluator, null, null));
        Assert.Contains(res.Items, i => i.Id == user.Id);
    }

    [Fact]
    public async Task UpdateAsync_ChangeRoleRequiringBranchWithoutBranch_Throws()
    {
        var user = await SeedUserAsync(RoleNames.Evaluator);
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _admin.UpdateAsync(user.Id, new UpdateUserRequest(null, RoleNames.Coach, null, null, null, null, null, null, null), "مدیر"));
        Assert.Contains("شعبه", ex.Message);
    }

    [Fact]
    public async Task UpdateAsync_SetSecondRole_EqualToPrimary_ClearsIt()
    {
        var user = await SeedUserAsync(RoleNames.Coach, (await SeedBranchAsync()).Id);
        user.SecondRole = RoleNames.Manager;
        user.SecondRoleStatus = RoleNames.Approved;
        await _db.SaveChangesAsync();

        var dto = await _admin.UpdateAsync(user.Id, new UpdateUserRequest(null, RoleNames.Manager, null, null, null, null, null, null, null), "مدیر");
        Assert.Equal(RoleNames.Manager, dto.Role);
        Assert.Null(dto.SecondRole);
        Assert.Null(dto.SecondRoleStatus);
    }

    [Fact]
    public async Task SetSecondRoleAsync_ManagerCanGrantDirectly()
    {
        var user = await SeedUserAsync(RoleNames.Coach, (await SeedBranchAsync()).Id);
        var dto = await _admin.SetSecondRoleAsync(user.Id, RoleNames.Evaluator, RoleNames.Approved, "مدیر");

        Assert.Equal(RoleNames.Evaluator, dto.SecondRole);
        Assert.Equal(RoleNames.Approved, dto.SecondRoleStatus);

        var cleared = await _admin.SetSecondRoleAsync(user.Id, null, null, "مدیر");
        Assert.Null(cleared.SecondRole);
    }

    [Fact]
    public async Task DeleteAsync_UserWithTrainingHistory_IsBlockedAndDeactivatedSuggestion()
    {
        var branch = await SeedBranchAsync();
        var user = await SeedUserAsync(RoleNames.Coach, branch.Id);
        _db.DailyReports.Add(new DailyReport
        {
            InstructorId = user.Id,
            BranchId = branch.Id,
            Subject = "گزارش هفتگی",
            Content = "متن گزارش",
            Date = DateTime.UtcNow
        });
        await _db.SaveChangesAsync();

        var res = await _admin.DeleteAsync(user.Id, "مدیر");
        Assert.False(res.Deleted);
        Assert.True(res.Blocked);
        Assert.True(res.BlockingRecords >= 1);
        Assert.Contains("غیرفعال", res.Message);
        Assert.NotNull(await _db.Users.FirstOrDefaultAsync(u => u.Id == user.Id));
    }

    [Fact]
    public async Task DeleteAsync_CleanUser_RemovesUserAndItsNotifications()
    {
        var user = await SeedUserAsync(RoleNames.Coach, (await SeedBranchAsync()).Id);
        _db.Notifications.Add(new Notification { UserId = user.Id, Title = "سلام", Body = "بدنه" });
        await _db.SaveChangesAsync();

        var res = await _admin.DeleteAsync(user.Id, "مدیر");
        Assert.True(res.Deleted);
        Assert.False(res.Blocked);
        Assert.Null(await _db.Users.FirstOrDefaultAsync(u => u.Id == user.Id));
        Assert.False(await _db.Notifications.AnyAsync(n => n.UserId == user.Id));
    }

    [Fact]
    public async Task DeleteAsync_LastActiveAdmin_IsBlocked()
    {
        var admin = await SeedUserAsync(RoleNames.Admin, (await SeedBranchAsync()).Id);
        var res = await _admin.DeleteAsync(admin.Id, "خود");
        Assert.True(res.Blocked);
        Assert.Contains("مدیر", res.Message);
    }

    [Fact]
    public async Task SetActiveAsync_KeepsHistory_AndBlocksLogin()
    {
        var branch = await SeedBranchAsync();
        var user = await SeedUserAsync(RoleNames.Coach, branch.Id);
        _db.DailyReports.Add(new DailyReport
        {
            InstructorId = user.Id,
            BranchId = branch.Id,
            Subject = "گزارش",
            Content = "متن",
            Date = DateTime.UtcNow
        });

        var dto = await _admin.SetActiveAsync(user.Id, false, "مدیر");
        Assert.False(dto.Active);
        Assert.Equal(1, await _db.DailyReports.CountAsync(r => r.InstructorId == user.Id));
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.LocalLoginAsync(user.Phone, "password123"));
    }
}
