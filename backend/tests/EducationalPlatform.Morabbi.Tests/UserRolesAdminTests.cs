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

        _users = new MorabbiUserService(_db, new TokenService(config), new AuditService(_db));
        _admin = new UserAdminService(_db, new AuditService(_db));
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
    [InlineData(RoleNames.BranchManager, false)]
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
    public async Task RegisterAsync_RoleRequiringBranchWithoutBranch_Throws(string role)
    {
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _users.RegisterAsync(new RegisterRequest("09121110001", "شخص", null, "password123", role, null, null)));
        Assert.Contains("شعبه", ex.Message);
        Assert.False(await _db.Users.AnyAsync(u => u.Phone == "09121110001"));
    }

    /// <summary>تصمیم محصول: «مسئول شعبه» دیگر در ثبت‌نام شعبه نمی‌خواهد (بازخورد #16).</summary>
    [Fact]
    public async Task RegisterAsync_BranchManagerWithoutBranch_IsAllowed()
    {
        var dto = await _users.RegisterAsync(new RegisterRequest(
            "09121110021", "مسئول شعبهٔ بدون شعبه", null, "password123", RoleNames.BranchManager, null, null));

        Assert.Equal(RoleNames.BranchManager, dto.Role);
        Assert.Null(dto.BranchId);
        Assert.Equal(RoleNames.Pending, dto.ApprovalStatus);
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
        user.RequestedRole = RoleNames.InstructorAssistant;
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
            _users.RequestSecondRoleAsync(user.Id, new RequestSecondRoleRequest(RoleNames.InstructorAssistant, null, null)));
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
        user.SecondRole = RoleNames.InstructorAssistant;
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
    public async Task ListAsync_RoleFilter_MatchesApprovedUserRoleRow_NotJustSecondRole()
    {
        var user = await SeedUserAsync(RoleNames.Coach);
        _db.UserRoles.Add(new UserRole
        {
            UserId = user.Id, Role = RoleNames.Evaluator, Status = RoleNames.Approved,
            ApprovedAt = DateTime.UtcNow
        });
        var pendingUser = await SeedUserAsync(RoleNames.Coach);
        _db.UserRoles.Add(new UserRole
        {
            UserId = pendingUser.Id, Role = RoleNames.Evaluator, Status = RoleNames.Pending
        });
        await _db.SaveChangesAsync();

        var res = await _admin.ListAsync(new UserListQuery(null, RoleNames.Evaluator, null, null));
        Assert.Equal(1, res.Total);
        Assert.Contains(res.Items, i => i.Id == user.Id);
        Assert.DoesNotContain(res.Items, i => i.Id == pendingUser.Id);
        Assert.Contains(RoleNames.Evaluator, res.Items.Single(i => i.Id == user.Id).ActiveRoleList!);
    }

    [Fact]
    public async Task ListAsync_OnlyMissingBranch_UsesUserRolesAwareFilter()
    {
        var branch = await SeedBranchAsync();
        var withBranch = await SeedUserAsync(RoleNames.Coach, branch.Id);
        // بی‌شعبهٔ بی‌ضرر (مسئول شعبه) در شمارش «کمبود شعبه» شمرده نمی‌شود؛
        // بی‌شعبه‌ای که نقشش (اصلی یا تکمیلیِ تأییدشده) شعبه می‌خواهد، شمرده می‌شود.
        var harmlessBranchless = await SeedUserAsync(RoleNames.BranchManager);
        var badBranchless = await SeedUserAsync(RoleNames.Evaluator);
        _db.UserRoles.Add(new UserRole
        {
            UserId = badBranchless.Id, Role = RoleNames.InstructorAssistant, Status = RoleNames.Approved,
            ApprovedAt = DateTime.UtcNow
        });
        await _db.SaveChangesAsync();

        var res = await _admin.ListAsync(new UserListQuery(null, null, null, null, OnlyMissingBranch: true));
        Assert.DoesNotContain(res.Items, i => i.Id == withBranch.Id);
        Assert.DoesNotContain(res.Items, i => i.Id == harmlessBranchless.Id);
        Assert.Contains(res.Items, i => i.Id == badBranchless.Id);
        Assert.Equal(1, res.MissingBranchCount);
    }

    [Fact]
    public async Task ManageRoleAsync_Grant_WritesUserRoleRow_LegacyColumnsAndAudit()
    {
        var user = await SeedUserAsync(RoleNames.Coach, (await SeedBranchAsync()).Id);
        var res = await _admin.ManageRoleAsync(user.Id, new ManageRoleRequest(RoleNames.Evaluator), "مدیر");

        Assert.Contains(RoleNames.Evaluator, res.ActiveRoles);
        Assert.Equal(RoleNames.Approved, res.Roles.Single(r => r.Role == RoleNames.Evaluator).Status);
        var fresh = await _db.Users.FirstAsync(u => u.Id == user.Id);
        Assert.Equal(RoleNames.Evaluator, fresh.SecondRole);
        Assert.Equal(RoleNames.Approved, fresh.SecondRoleStatus);
        Assert.NotNull(await _db.UserRoles.FirstOrDefaultAsync(r =>
            r.UserId == user.Id && r.Role == RoleNames.Evaluator && r.Status == RoleNames.Approved));
        var audit = await _db.AuditLogs.SingleAsync(a => a.Action == "role.grant");
        Assert.Equal(user.Id, audit.TargetUserId);
        Assert.Contains(RoleNames.Evaluator, audit.NewValue);
    }

    [Fact]
    public async Task ManageRoleAsync_BranchRoleForBranchlessUser_Throws()
    {
        var user = await SeedUserAsync(RoleNames.Evaluator);
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _admin.ManageRoleAsync(user.Id, new ManageRoleRequest(RoleNames.InstructorAssistant), "مدیر"));
        Assert.Contains("شعبه", ex.Message);
        Assert.False(await _db.UserRoles.AnyAsync(r => r.UserId == user.Id));
    }

    [Fact]
    public async Task RevokeRoleAsync_SetsRejected_CleansLegacyAndLogs()
    {
        var user = await SeedUserAsync(RoleNames.Coach, (await SeedBranchAsync()).Id);
        await _admin.ManageRoleAsync(user.Id, new ManageRoleRequest(RoleNames.Evaluator), "مدیر");

        var res = await _admin.RevokeRoleAsync(user.Id, RoleNames.Evaluator, "مدیر");
        Assert.DoesNotContain(RoleNames.Evaluator, res.ActiveRoles);

        var fresh = await _db.Users.FirstAsync(u => u.Id == user.Id);
        Assert.Null(fresh.SecondRole);
        var row = await _db.UserRoles.SingleAsync(r => r.UserId == user.Id && r.Role == RoleNames.Evaluator);
        Assert.Equal(RoleNames.Rejected, row.Status);
        Assert.NotNull(row.RevokedAt);
        Assert.True(await _db.AuditLogs.AnyAsync(a => a.Action == "role.revoke" && a.TargetUserId == user.Id));
    }

    [Fact]
    public async Task RevokeRoleAsync_PrimaryOrUnknownRole_Throws()
    {
        var user = await SeedUserAsync(RoleNames.Coach);
        var exPrimary = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _admin.RevokeRoleAsync(user.Id, RoleNames.Coach, "مدیر"));
        Assert.Contains("نقش اصلی", exPrimary.Message);

        var exUnknown = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _admin.RevokeRoleAsync(user.Id, RoleNames.Evaluator, "مدیر"));
        Assert.Contains("ثبت نشده", exUnknown.Message);
    }

    [Fact]
    public async Task SetRequestedRoleAsync_Change_AlignsPendingPrimary_AndLogs()
    {
        var user = await SeedUserAsync(RoleNames.Coach, approval: RoleNames.Pending);
        var dto = await _admin.SetRequestedRoleAsync(user.Id, RoleNames.Evaluator, "مدیر");

        Assert.Equal(RoleNames.Evaluator, dto.RequestedRole);
        Assert.Equal(RoleNames.Evaluator, dto.Role);
        Assert.True(await _db.AuditLogs.AnyAsync(a => a.Action == "role.change_primary" && a.TargetUserId == user.Id));
        var change = await _db.AuditLogs.SingleAsync(a => a.Action == "role.requested_change");
        Assert.Equal(user.Id, change.TargetUserId);
        Assert.Equal(RoleNames.Coach, change.OldValue);
        Assert.Equal(RoleNames.Evaluator, change.NewValue);
    }

    [Fact]
    public async Task SetRequestedRoleAsync_Clear_SetsNull_AndLogs()
    {
        var user = await SeedUserAsync(RoleNames.Coach, approval: RoleNames.Pending);
        var dto = await _admin.SetRequestedRoleAsync(user.Id, null, "مدیر");
        Assert.Null(dto.RequestedRole);
        var audit = await _db.AuditLogs.SingleAsync(a => a.Action == "role.requested_clear");
        Assert.Equal(RoleNames.Coach, audit.OldValue);
    }

    [Fact]
    public async Task SetRequestedRoleAsync_InvalidOrBranchRoleForBranchless_Throws()
    {
        var user = await SeedUserAsync(RoleNames.Evaluator);
        Assert.NotNull(user.RequestedRole); // ثبت‌نام خودش نقش درخواستی را نگه می‌دارد
        var exInvalid = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _admin.SetRequestedRoleAsync(user.Id, "not_a_role", "مدیر"));
        Assert.Contains("معتبر نیست", exInvalid.Message);

        var exBranch = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _admin.SetRequestedRoleAsync(user.Id, RoleNames.InstructorAssistant, "مدیر"));
        Assert.Contains("شعبه", exBranch.Message);
        Assert.Equal(RoleNames.Evaluator, (await _db.Users.FirstAsync(u => u.Id == user.Id)).RequestedRole);
    }

    [Fact]
    public async Task Dashboard_BranchlessBranchManager_SeesNothing()
    {
        var branch = await SeedBranchAsync();
        var coach = await SeedUserAsync(RoleNames.Coach, branch.Id);
        _db.DailyReports.Add(new DailyReport
        {
            InstructorId = coach.Id, BranchId = branch.Id,
            Subject = "گزارش", Content = "متن", Status = "SUBMITTED"
        });
        _db.LessonPlans.Add(new LessonPlan
        {
            InstructorId = coach.Id, BranchId = branch.Id,
            Title = "طرح", Status = "SUBMITTED"
        });
        var bm = await SeedUserAsync(RoleNames.BranchManager);
        await _db.SaveChangesAsync();

        var dash = new DashboardService(_db, null!);
        Assert.Equal(0, TotalOf(await dash.GetSummaryAsync(bm.Id, RoleNames.BranchManager, null), "reports"));
        Assert.Equal(0, TotalOf(await dash.GetSummaryAsync(bm.Id, RoleNames.BranchManager, null), "lessonPlans"));

        // کنترل مثبت: همان منطق با شعبه، فقط دادهٔ همان شعبه را می‌بیند.
        Assert.Equal(1, TotalOf(await dash.GetSummaryAsync(bm.Id, RoleNames.BranchManager, new[] { branch.Id }), "reports"));
        Assert.Equal(1, TotalOf(await dash.GetSummaryAsync(bm.Id, RoleNames.BranchManager, new[] { branch.Id }), "lessonPlans"));
    }

    /// <summary>خواندن total از شیء ناشناس داشبورد (نوع آن anonymous است).</summary>
    private static int TotalOf(object summary, string section)
    {
        var sectionObj = summary.GetType().GetProperty(section)!.GetValue(summary)!;
        var total = sectionObj.GetType().GetProperty("total")!.GetValue(sectionObj);
        return total is int i ? i : Convert.ToInt32(total);
    }

    [Fact]
    public void CreateTokenForRole_EmitsSingleRoleClaim_WithScopedFlag()
    {
        var user = new MorabbiUser
        {
            Name = "کاربر چندنقشی",
            Phone = "09120000100",
            Role = RoleNames.Coach,
            SecondRole = RoleNames.Evaluator,
            SecondRoleStatus = RoleNames.Approved,
            BranchId = 7,
            ApprovalStatus = RoleNames.Approved
        };

        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["LocalAuth:Secret"] = "test-secret-test-secret-test-secret-123"
        }).Build();
        var tokens = new TokenService(config);

        var scopedJwt = new JwtSecurityTokenHandler().ReadJwtToken(tokens.CreateTokenForRole(user, RoleNames.Evaluator));
        var scopedRoles = scopedJwt.Claims.Where(c => c.Type == "role").Select(c => c.Value).ToArray();
        Assert.Equal(new[] { RoleNames.Evaluator }, scopedRoles);
        Assert.Equal("1", scopedJwt.Claims.Single(c => c.Type == "scoped").Value);
        Assert.Equal("7", scopedJwt.Claims.Single(c => c.Type == "branchId").Value);

        // نشست کامل: هر دو نقش و بدون پرچم scoped.
        var fullJwt = new JwtSecurityTokenHandler().ReadJwtToken(tokens.CreateToken(user));
        var fullRoles = fullJwt.Claims.Where(c => c.Type == "role").Select(c => c.Value).OrderBy(r => r).ToArray();
        Assert.Equal(new[] { RoleNames.Coach, RoleNames.Evaluator }.OrderBy(r => r).ToArray(), fullRoles);
        Assert.DoesNotContain(fullJwt.Claims, c => c.Type == "scoped");
    }

    [Fact]
    public void CreateTokenForRole_InactiveRole_Throws()
    {
        var user = new MorabbiUser
        {
            Name = "کاربر",
            Phone = "09120000101",
            Role = RoleNames.Coach,
            SecondRole = RoleNames.Evaluator,
            SecondRoleStatus = RoleNames.Pending,
            ApprovalStatus = RoleNames.Approved
        };

        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["LocalAuth:Secret"] = "test-secret-test-secret-test-secret-123"
        }).Build();

        var ex = Assert.Throws<InvalidOperationException>(() =>
            new TokenService(config).CreateTokenForRole(user, RoleNames.Evaluator));
        Assert.Contains("نقش انتخابی از نقش‌های فعال", ex.Message);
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
