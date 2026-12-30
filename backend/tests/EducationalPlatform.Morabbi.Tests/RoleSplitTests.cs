using EducationalPlatform.Morabbi.Application.Constants;
using Xunit;

namespace EducationalPlatform.Morabbi.Tests;

/// <summary>
/// تفکیک «دو خط» (سند طوفان فکری §۱۰-بستۀ دو خط + بازخورد کاربر ۱۴۰۵/۱۰/۱۰):
/// خط اداری (مالکیت شعبه) = تأیید/ارجاع گزارش و طرح‌درس؛ خط تربیتی (ارزیابی) = چک‌لیست/۱+۱
/// که «امکان پیشنهاد بهبود برای ارزیاب و مسئول آموزش و ستاد» باقی می‌ماند.
/// </summary>
public class RoleSplitTests
{
    private static string[] RolesFor(string key) =>
        RolePermissions.Capabilities.Single(c => c.Key == key).Roles;

    [Fact]
    public void ReportReview_IsAdminLine_EvaluatorHasNoReview()
    {
        var roles = RolesFor("reports.review");

        Assert.DoesNotContain(RoleNames.Evaluator, roles);
        Assert.Contains(RoleNames.BranchManager, roles);
        Assert.Contains(RoleNames.BranchExecManager, roles);
        Assert.Contains(RoleNames.Manager, roles);
        Assert.Contains(RoleNames.Admin, roles);
    }

    [Fact]
    public void EvaluationsDo_IsEducationalLine_WithoutBranchManager()
    {
        var roles = RolesFor("evaluations.do");

        Assert.Contains(RoleNames.Evaluator, roles);
        Assert.Contains(RoleNames.Manager, roles);
        Assert.Contains(RoleNames.Admin, roles);
        Assert.DoesNotContain(RoleNames.BranchManager, roles);
        Assert.DoesNotContain(RoleNames.BranchExecManager, roles);
    }

    [Fact]
    public void AcademyReview_FollowsEducationalLine()
    {
        var roles = RolesFor("academy.review");

        Assert.Contains(RoleNames.Evaluator, roles);
        Assert.Contains(RoleNames.Manager, roles);
        Assert.DoesNotContain(RoleNames.BranchManager, roles);
    }

    [Fact]
    public void ModelPlanMarking_StaysAdminLine()
    {
        var roles = RolesFor("plans.model");

        Assert.DoesNotContain(RoleNames.Evaluator, roles);
        Assert.Contains(RoleNames.BranchManager, roles);
    }

    [Fact]
    public void RoleMatrix_PageShowsTheSameSplit_AsServer()
    {
        // صفحۀ «راهنمای نقش‌ها» از همین منبع تغذیه می‌شود (بازخورد #۱۷) —
        // پس یکی‌بودن دو «خط» هم در API و هم در UI تضمین است.
        var mine = RolePermissions.For(new[] { RoleNames.Evaluator }).Select(c => c.Key).ToArray();

        Assert.Contains("evaluations.do", mine);
        Assert.DoesNotContain("reports.review", mine);

        var branchManager = RolePermissions.For(new[] { RoleNames.BranchManager }).Select(c => c.Key).ToArray();
        Assert.Contains("reports.review", branchManager);
        Assert.DoesNotContain("evaluations.do", branchManager);
    }
}
