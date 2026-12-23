using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Application.Extensions;
using EducationalPlatform.Morabbi.Domain.Entities;
using Xunit;

namespace EducationalPlatform.Morabbi.Tests;

/// <summary>
/// دامنهٔ شعبه (resolver متمرکز چندشعبگی) + حریم خصوصی نام (آقای/خانم + نام خانوادگی).
/// </summary>
public class BranchScopeAndNameTests
{
    private static MorabbiUser User(string role, int? branchId = null, params int[] extraBranchIds)
    {
        var u = new MorabbiUser { Role = role, BranchId = branchId, Active = true, ApprovalStatus = "approved" };
        foreach (var b in extraBranchIds)
        {
            u.UserBranches.Add(new UserBranch { BranchId = b });
        }
        return u;
    }

    // ===== RoleNames =====

    [Fact]
    public void RoleNames_New_Roles_Defined()
    {
        Assert.Equal("branch_exec_manager", RoleNames.BranchExecManager);
        Assert.Equal("مدیر اجرایی شعبه", RoleNames.Label(RoleNames.BranchExecManager));
        Assert.Contains(RoleNames.BranchManager, RoleNames.BranchAdmins);
        Assert.Contains(RoleNames.BranchExecManager, RoleNames.BranchAdmins);
        foreach (var r in new[] { RoleNames.Admin, RoleNames.Manager, RoleNames.QuranOfficer,
            RoleNames.QuranOfficerBrothers, RoleNames.QuranOfficerSisters })
        {
            Assert.Contains(r, RoleNames.GlobalScope);
            Assert.True(RoleNames.IsGlobalScope(r));
        }
        Assert.False(RoleNames.IsGlobalScope(RoleNames.Coach));
    }

    // ===== UserBranchScope.Resolve =====

    [Theory]
    [InlineData(RoleNames.Admin)]
    [InlineData(RoleNames.Manager)]
    [InlineData(RoleNames.QuranOfficer)]
    [InlineData(RoleNames.QuranOfficerBrothers)]
    [InlineData(RoleNames.QuranOfficerSisters)]
    public void Global_Roles_Are_Branchless_Global(string role)
    {
        // حتی اگر شعبهٔ کهنه داشته باشند، دامنه سراسری است (فیلد شعبه صرف‌نظر می‌شود).
        var scope = UserBranchScope.Resolve(User(role, branchId: 7, 8));
        Assert.True(scope.IsGlobal);
    }

    [Fact]
    public void Branch_Manager_Sees_Primary_Plus_Extras()
    {
        var scope = UserBranchScope.Resolve(User(RoleNames.BranchManager, 3, 5, 6, 3));
        Assert.False(scope.IsGlobal);
        Assert.False(scope.IsNone);
        Assert.Equal(new[] { 3, 5, 6 }, scope.BranchIds.OrderBy(x => x).ToArray());
        Assert.True(scope.Contains(5));
        Assert.False(scope.Contains(9));
    }

    [Fact]
    public void Branch_Exec_Manager_Is_Multi_Branch_Too()
    {
        var scope = UserBranchScope.Resolve(User(RoleNames.BranchExecManager, 2, 4, 9));
        Assert.Equal(new[] { 2, 4, 9 }, scope.BranchIds.OrderBy(x => x).ToArray());
    }

    [Fact]
    public void Branch_Manager_Without_Branch_Is_None_Not_Global()
    {
        var scope = UserBranchScope.Resolve(User(RoleNames.BranchManager));
        Assert.True(scope.IsNone);
        Assert.False(scope.IsGlobal);
        Assert.Empty(scope.BranchIds);
    }

    [Fact]
    public void Coach_Sees_Only_Primary_Branch()
    {
        var withBranch = UserBranchScope.Resolve(User(RoleNames.Coach, 4, 9));
        Assert.Equal(new[] { 4 }, withBranch.BranchIds);

        var noBranch = UserBranchScope.Resolve(User(RoleNames.Coach));
        Assert.True(noBranch.IsNone);
    }

    [Fact]
    public void Branchless_Evaluator_Keeps_Legacy_Global_View()
    {
        Assert.True(UserBranchScope.Resolve(User(RoleNames.Evaluator)).IsGlobal);
        Assert.True(UserBranchScope.Resolve(User(RoleNames.BrothersSkillsSupervisor)).IsGlobal);
    }

    [Fact]
    public void Session_Role_Overrides_Primary_Role()
    {
        // کاربری که نقش اصلی‌اش مربی است ولی در نشست «مدیر شعبه» سوییچ کرده → دامنهٔ مدیر شعبه.
        var u = User(RoleNames.Coach, 1, 2);
        var scope = UserBranchScope.Resolve(u, RoleNames.BranchManager);
        Assert.Equal(new[] { 1, 2 }, scope.BranchIds.OrderBy(x => x).ToArray());
    }

    // ===== NamePresenter =====

    [Theory]
    [InlineData("male", "آقای موسوی")]
    [InlineData("female", "خانم موسوی")]
    [InlineData("MALE", "آقای موسوی")]
    [InlineData(null, "موسوی")]
    [InlineData("", "موسوی")]
    public void Masked_Viewer_Sees_Title_Plus_Last_Name(string? gender, string expected)
    {
        Assert.Equal(expected, NamePresenter.Present("علی رضا موسوی", gender, canSeeFullNames: false));
    }

    [Fact]
    public void Full_Name_Viewer_And_Last_Word()
    {
        Assert.Equal("زهرا سادات موسوی", NamePresenter.Present("زهرا سادات موسوی", "female", canSeeFullNames: true));
        Assert.Equal("موسوی", NamePresenter.LastWord("زهرا سادات موسوی"));
        Assert.Null(NamePresenter.Present(null, "male", false));
        Assert.Equal("  ", NamePresenter.Present("  ", "male", false));
        // تک‌کلمه‌ای: نام خانوادگی = همان کلمه
        Assert.Equal("آقای بی‌نام", NamePresenter.Present("بی‌نام", "male", false));
    }
}
