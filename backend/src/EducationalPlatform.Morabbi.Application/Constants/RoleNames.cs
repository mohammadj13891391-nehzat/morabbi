namespace EducationalPlatform.Morabbi.Application.Constants;

/// <summary>
/// نقش‌های سامانه. کاربر یک نقش اصلی دارد و می‌تواند با تأیید مدیر یک نقش دوم هم داشته باشد.
/// </summary>
public static class RoleNames
{
    public const string Admin = "admin";
    public const string Manager = "manager";
    public const string BranchManager = "branch_manager";
    public const string Coach = "coach";
    public const string InstructorAssistant = "instructor_assistant";
    /// <summary>مربی یار — یارِ مربی در حلقه، سطح دسترسی هم‌خانوادهٔ مربی.</summary>
    public const string CoachAssistant = "coach_assistant";
    public const string Evaluator = "evaluator";
    public const string BrothersSkillsSupervisor = "brothers_skills_supervisor";
    public const string SistersSkillsSupervisor = "sisters_skills_supervisor";

    public static readonly string[] All =
    {
        Admin, Manager, BranchManager, Coach, InstructorAssistant, CoachAssistant,
        Evaluator, BrothersSkillsSupervisor, SistersSkillsSupervisor
    };

    public static readonly string[] Staff =
    {
        Admin, Manager, BranchManager, Evaluator, BrothersSkillsSupervisor, SistersSkillsSupervisor
    };

    public const string StaffRoles = "admin,manager,branch_manager,evaluator,brothers_skills_supervisor,sisters_skills_supervisor";
    public const string AdminManager = "admin,manager";

    /// <summary>نقش‌های خانوادۀ مربی (کسی که با متربیان کار می‌کند و به شعبه نیاز دارد).</summary>
    public static readonly string[] CoachLike = { Coach, InstructorAssistant, CoachAssistant };

    /// <summary>این نقش‌ها حتماً باید به یک شعبه متصل باشند (در ثبت‌نام و ویرایش).</summary>
    public static readonly string[] RequiresBranch = { Coach, InstructorAssistant, CoachAssistant, BranchManager };

    /// <summary>
    /// ترتیب اولویت نقش‌ها؛ هرچه جلوتر، دسترسی فراگیرتر.
    /// برای این است که کاربر «مربی + ارزیاب» در منطق سرویس‌ها با نقش مؤثرِ ارزیاب دیده شود.
    /// </summary>
    private static readonly string[] PrivilegeOrder =
    {
        Admin, Manager, BranchManager, Evaluator,
        BrothersSkillsSupervisor, SistersSkillsSupervisor,
        Coach, InstructorAssistant, CoachAssistant
    };

    public const string Pending = "pending";
    public const string Approved = "approved";
    public const string Rejected = "rejected";

    public static bool IsKnown(string? role) => !string.IsNullOrWhiteSpace(role) && All.Contains(role);

    private static readonly Dictionary<string, string> PersianLabels = new()
    {
        [Admin] = "مدیر کل",
        [Manager] = "مدیر",
        [BranchManager] = "مسئول شعبه",
        [Coach] = "مربی",
        [InstructorAssistant] = "دستیار مربی",
        [CoachAssistant] = "مربی یار",
        [Evaluator] = "ارزیاب",
        [BrothersSkillsSupervisor] = "ناظر مهارت‌های برادران",
        [SistersSkillsSupervisor] = "ناظر مهارت‌های خواهران"
    };

    /// <summary>نام فارسی نقش — برای پیام‌های خطای سرور (هم‌نام با ROLE_LABELS فرانت).</summary>
    public static string Label(string? role) =>
        role is not null && PersianLabels.TryGetValue(role, out var label) ? label : role ?? "—";

    /// <summary>آیا این نقش حتماً به شعبه نیاز دارد؟</summary>
    public static bool RequiresBranchFor(string? role) =>
        !string.IsNullOrWhiteSpace(role) && RequiresBranch.Contains(role);

    /// <summary>نقش مؤثر = بالاترین دسترسی میان نقش اصلی و نقش دوم تأییدشده.</summary>
    public static string Effective(string? primary, string? second, string? secondStatus)
    {
        var roles = new List<string>();
        if (IsKnown(primary)) roles.Add(primary!);
        if (secondStatus == Approved && IsKnown(second)) roles.Add(second!);
        if (roles.Count == 0) return primary ?? Coach;
        return roles.MinBy(r =>
        {
            var index = Array.IndexOf(PrivilegeOrder, r);
            return index < 0 ? int.MaxValue : index;
        })!;
    }

    /// <summary>
    /// همۀ نقش‌های فعال کاربر (برای claimهای JWT و چک دسترسی).
    /// </summary>
    public static string[] ActiveRoles(string? primary, string? second, string? secondStatus)
    {
        var roles = new List<string>();
        if (IsKnown(primary) && !roles.Contains(primary!)) roles.Add(primary!);
        if (secondStatus == Approved && IsKnown(second) && !roles.Contains(second!)) roles.Add(second!);
        return roles.Count > 0 ? roles.Distinct().ToArray() : new[] { Coach };
    }

    /// <summary>بالاترین دسترسی میان مجموعه‌ای از نقش‌ها (برای «نقش مؤثر» در لاگ و فیلترها).</summary>
    public static string Highest(IEnumerable<string>? roles)
    {
        var list = (roles ?? Array.Empty<string>()).Where(IsKnown).Distinct().ToList();
        if (list.Count == 0) return Coach;
        return list.MinBy(r =>
        {
            var index = Array.IndexOf(PrivilegeOrder, r);
            return index < 0 ? int.MaxValue : index;
        })!;
    }
}
