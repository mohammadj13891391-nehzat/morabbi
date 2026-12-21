namespace EducationalPlatform.Morabbi.Application.Constants;

/// <summary>
/// نقش‌های سامانه. کاربر یک نقش اصلی دارد و می‌تواند با تأیید مدیر یک نقش دوم هم داشته باشد.
/// </summary>
public static class RoleNames
{
    public const string Admin = "admin";
    public const string Manager = "manager";
    public const string BranchManager = "branch_manager";
    /// <summary>مدیر اجرایی شعبه — دسترسی‌های همان «مسئول شعبه»، با مسئولیت همزمان چند شعبه.</summary>
    public const string BranchExecManager = "branch_exec_manager";
    public const string Coach = "coach";
    public const string InstructorAssistant = "instructor_assistant";
    /// <summary>مربی یار — یارِ مربی در حلقه، سطح دسترسی هم‌خانوادهٔ مربی.</summary>
    public const string CoachAssistant = "coach_assistant";
    public const string Evaluator = "evaluator";
    public const string BrothersSkillsSupervisor = "brothers_skills_supervisor";
    public const string SistersSkillsSupervisor = "sisters_skills_supervisor";
    /// <summary>مسئول قرآن — دید مرکزی بر همۀ شعب.</summary>
    public const string QuranOfficer = "quran_officer";
    /// <summary>مسئول قرآن برادران — دید محدود به شعبه‌های پسرانه.</summary>
    public const string QuranOfficerBrothers = "quran_officer_brothers";
    /// <summary>مسئول قرآن خواهران — دید محدود به شعبه‌های دخترانه.</summary>
    public const string QuranOfficerSisters = "quran_officer_sisters";

    public static readonly string[] All =
    {
        Admin, Manager, BranchManager, BranchExecManager, Coach, InstructorAssistant, CoachAssistant,
        Evaluator, BrothersSkillsSupervisor, SistersSkillsSupervisor,
        QuranOfficer, QuranOfficerBrothers, QuranOfficerSisters
    };

    public static readonly string[] Staff =
    {
        Admin, Manager, BranchManager, BranchExecManager, Evaluator, BrothersSkillsSupervisor, SistersSkillsSupervisor,
        QuranOfficer, QuranOfficerBrothers, QuranOfficerSisters
    };

    public const string StaffRoles = "admin,manager,branch_manager,branch_exec_manager,evaluator,brothers_skills_supervisor,sisters_skills_supervisor,quran_officer,quran_officer_brothers,quran_officer_sisters";

    /// <summary>
    /// کادر تربیتی: Staff + خانوادۀ مربی. برای عملیات روزمرۀ کار با متربیان
    /// (افراد/حضورغیاب) که مربی و مربی‌یار هم باید بتوانند انجام دهند.
    /// </summary>
    public const string TarbiyatiRoles = StaffRoles + ",coach,instructor_assistant,coach_assistant";

    /// <summary>نقش‌هایی که دیدشان به یک جنسیت از شعب محدود می‌شود (برادران/خواهران).</summary>
    public static readonly string[] BoysScoped = { BrothersSkillsSupervisor, QuranOfficerBrothers };
    public static readonly string[] GirlsScoped = { SistersSkillsSupervisor, QuranOfficerSisters };
    public const string AdminManager = "admin,manager";

    /// <summary>نقش‌های خانوادۀ مربی (کسی که با متربیان کار می‌کند و به شعبه نیاز دارد).</summary>
    public static readonly string[] CoachLike = { Coach, InstructorAssistant, CoachAssistant };

    /// <summary>
    /// مدیران شعبه: «مسئول شعبه» + «مدیر اجرایی شعبه» — دسترسی‌ها یکسان‌اند و هر دو
    /// می‌توانند همزمان مسئول چند شعبه باشند.
    /// </summary>
    public static readonly string[] BranchAdmins = { BranchManager, BranchExecManager };
    public const string BranchAdminRoles = "branch_manager,branch_exec_manager";

    /// <summary>
    /// نقش‌های شعبه‌ای که ابلاغ سیاست به آن‌ها می‌رود: مسئول شعبه + خانوادۀ مربی.
    /// (جدا از <see cref="RequiresBranch"/>، چون «مسئول شعبه» دیگر شعبه‌الزامی نیست
    /// ولی همچنان مخاطب ابلاغ است.)
    /// </summary>
    public static readonly string[] BranchStaff = { BranchManager, Coach, InstructorAssistant, CoachAssistant };

    /// <summary>
    /// این نقش‌ها حتماً باید به یک شعبه متصل باشند (در ثبت‌نام و ویرایش).
    /// نکته: «مسئول شعبه» و «مدیر اجرایی» عمداً خارج‌اند — با تصمیم محصول، مدیران از
    /// الزام انتخاب شعبه آزادند؛ دامنهٔ دید آن‌ها وقتی بی‌شعبه‌اند «هیچ» است (نه سراسری)
    /// — به همان دلیل در سرویس‌ها empty-safe شده.
    /// </summary>
    public static readonly string[] RequiresBranch = { Coach, InstructorAssistant, CoachAssistant };

    /// <summary>
    /// نقش‌های «سراسری»: قلمروی آن‌ها کل سامانه است و به شعبه متصل نمی‌شوند
    /// (مدیر کل، مدیر، و سه نقش مسئول قرآن). در فرم کاربر، فیلد شعبه برای این‌ها پنهان است.
    /// </summary>
    public static readonly string[] GlobalScope =
    {
        Admin, Manager, QuranOfficer, QuranOfficerBrothers, QuranOfficerSisters
    };

    /// <summary>آیا این نقش قلمرو سراسری دارد (بدون شعبه)؟</summary>
    public static bool IsGlobalScope(string? role) =>
        !string.IsNullOrWhiteSpace(role) && GlobalScope.Contains(role);

    /// <summary>
    /// ترتیب اولویت نقش‌ها؛ هرچه جلوتر، دسترسی فراگیرتر.
    /// برای این است که کاربر «مربی + ارزیاب» در منطق سرویس‌ها با نقش مؤثرِ ارزیاب دیده شود.
    /// </summary>
    private static readonly string[] PrivilegeOrder =
    {
        Admin, Manager, BranchManager, BranchExecManager, Evaluator,
        BrothersSkillsSupervisor, SistersSkillsSupervisor,
        QuranOfficer, QuranOfficerBrothers, QuranOfficerSisters,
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
        [BranchExecManager] = "مدیر اجرایی شعبه",
        [Coach] = "مربی",
        [InstructorAssistant] = "دستیار مربی",
        [CoachAssistant] = "مربی یار",
        [Evaluator] = "ارزیاب",
        [BrothersSkillsSupervisor] = "ناظر مهارت‌های برادران",
        [SistersSkillsSupervisor] = "ناظر مهارت‌های خواهران",
        [QuranOfficer] = "مسئول قرآن",
        [QuranOfficerBrothers] = "مسئول قرآن برادران",
        [QuranOfficerSisters] = "مسئول قرآن خواهران"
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
