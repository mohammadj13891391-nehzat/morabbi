namespace EducationalPlatform.Morabbi.Application.Constants;

/// <summary>یک «توانایی» در سامانه + نقش‌هایی که آن را دارند.</summary>
/// <param name="Key">شناسۀ انگلیسی ثابت (برای مقایسه در کد/فرانت).</param>
/// <param name="Label">عنوان فارسی کوتاه.</param>
/// <param name="Description">توضیح یک‌خطی «این دسترسی دقیقاً چه کاری می‌دهد».</param>
/// <param name="Roles">نقش‌های دارای این توانایی (همان claim «role» در JWT).</param>
public sealed record RoleCapability(string Key, string Label, string Description, string[] Roles);

/// <summary>
/// ماتریس رسمی دسترسی‌ها — تنها منبع حقیقت برای «هر نقش چه کاری می‌تواند بکند».
/// ⚠️ این جدول باید با گاردهای واقعی کنترلرها هم‌خوان باشد؛ صفحهٔ «راهنمای نقش‌ها»
/// و <c>GET /api/roles/matrix</c> از همین‌جا خوانده می‌شوند (بازخورد #17).
/// </summary>
public static class RolePermissions
{
    /// <summary>همۀ نقش‌های ستادی (دید گروهی دارند، نه فقط دادهٔ خود).</summary>
    private static readonly string[] Staff = RoleNames.Staff;

    /// <summary>خانوادۀ مربی (کاربر عادی سامانه).</summary>
    private static readonly string[] Coaches = RoleNames.CoachLike;

    /// <summary>مدیران ستادی.</summary>
    private static readonly string[] HQ = { RoleNames.Admin, RoleNames.Manager };

    /// <summary>مدیران شعبه به بالا (مسئول شعبه + مدیر اجرایی شعبه + مدیران ستادی).</summary>
    private static readonly string[] BranchUp =
        { RoleNames.Admin, RoleNames.Manager, RoleNames.BranchManager, RoleNames.BranchExecManager };

    /// <summary>ارزیاب و بالاتر (مسیرهای بررسی/تأیید).</summary>
    private static readonly string[] Reviewers =
        { RoleNames.Admin, RoleNames.Manager, RoleNames.BranchManager, RoleNames.BranchExecManager, RoleNames.Evaluator };

    /// <summary>
    /// «خط تربیتی»: ارزیاب + مسئول آموزش (manager) + ستاد (admin).
    /// ارزیابی تربیتی و چک‌لیست ۱+۱ (پیشنهاد بهبود) فقط دست این سه است؛
    /// مسئول شعبه «خط اداری» را دارد و دیگر ارزیابی ثبت نمی‌کند.
    /// </summary>
    private static readonly string[] Evaluators = { RoleNames.Admin, RoleNames.Manager, RoleNames.Evaluator };

    public static readonly IReadOnlyList<RoleCapability> Capabilities = new List<RoleCapability>
    {
        new("auth.session", "ورود و نشست",
            "ورود، مشاهدهٔ پروفایل، تغییر رمز و درخواست نقش تکمیلی.", RoleNames.All),

        new("auth.switch_role", "سوییچ نقش در همان نشست",
            "اگر بیش از یک نقش تأییدشده داشته باشید، می‌توانید بدون خروج، نشست را روی یک نقش ببندید "
            + "تا دسترسی‌های نقش‌های دیگر قفل شود.", RoleNames.All),

        new("dashboard.personal", "داشبورد شخصی",
            "آمار گزارش‌ها و طرح‌های درس خودِ کاربر.", RoleNames.All),

        new("dashboard.staff", "داشبورد ستادی/شعبه‌ای",
            "تیم شعبه، KPIهای هفتگی و شمارۀ کاربران در انتظار تأیید.", Staff),

        new("reports.own", "گزارش روزانۀ خود",
            "ثبت، ویرایش و مشاهدهٔ گزارش‌های روزانۀ خودش.", RoleNames.All),

        new("reports.branch", "گزارش مربیان شعبه",
            "دیدن گزارش روزانۀ همهٔ مربیان شعبه (نه فقط خودش).", BranchUp),

        new("reports.review", "بررسی و تأیید گزارش",
            "تغییر وضعیت گزارش‌ها به تأیید / در حال بررسی / ارجاع با یادداشت (خط اداری: مالکیت شعبه + ستاد؛ اریاب این را ندارد).", BranchUp),

        new("plans.own", "طرح درس خود",
            "ساخت و ویرایش طرح درس شخصی.", RoleNames.All),

        new("plans.model", "انتخاب طرح درس الگو",
            "علامت‌گذاری یک طرح درس به‌عنوان الگو برای بقیه.", BranchUp),

        new("plans.branch", "طرح درس‌های شعبه",
            "فهرست و بازکردن طرح درس سایر مربیان شعبه.", BranchUp),

        new("evaluations.do", "ثبت ارزیابی",
            "ارزیابی رسمی و چک‌لیست ۱+۱ با پیشنهاد بهبود (خط تربیتی: ارزیاب + مسئول آموزش + ستاد).", Evaluators),

        new("evaluations.metrics", "شاخص‌های ارزیابی",
            "مشاهدۀ معیارها و روند نمرات.", Staff),

        new("recognitions.grant", "قدردانی و امتیاز",
            "ثبت قدردانی/امتیاز برای مربیان.", Reviewers),

        new("academy.learn", "دانش آکادمی",
            "مشاهدهٔ دوره‌های منتشرشده و ثبت‌نام در آن‌ها.", RoleNames.All),

        new("academy.manage", "مدیریت دوره‌های آکادمی",
            "ساخت/ویرایش دوره، هفته و درس و انتشار آن.", BranchUp),

        new("academy.review", "ارزیابی تکالیف آکادمی",
            "قبول/رد تکلیف مربی و ثبت نمره.", Evaluators),

        new("analytics.view", "تحلیل و نمودارها",
            "تحلیل معیارهای تربیتی و نمودارهای روند.", Staff),

        new("analytics.instructors", "فهرست مربیان برای تحلیل",
            "انتخاب مربی برای تحلیل عملکرد.", Staff),

        new("export.data", "خروجی گرفتن",
            "CSV گزارش‌ها/طرح‌های درس و PDF ماهانۀ شعبه.", Staff),

        new("ai.assistant", "دستیار هوشمند",
            "پرسش از دستیار تربیتی و پیشنهاد طرح درس.", Reviewers),

        new("content.books", "کتب و منابع درسی",
            "فهرست منابع؛ ویرایش آن فقط با تأیید مدیر ستادی.", BranchUp),

        new("content.reference", "مراجع قرآن و روایات",
            "جستجو و مطالعۀ آیات، روایات و کتب مرجع.", RoleNames.All),

        new("users.list", "فهرست افراد",
            "جستجو و فیلتر کاربران — مسئول شعبه فقط شعبۀ خودش.", BranchUp),

        new("users.edit", "ویرایش کاربر",
            "نام، شعبه، حلقه، نقش و وضعیت کاربر.", BranchUp),

        new("users.approve", "تأیید یا رد درخواست عضویت",
            "بررسی درخواست‌های ثبت‌نام و نقش تکمیلی در انتظار.", BranchUp),

        new("roles.manage", "اعطا و عزل نقش",
            "افزودن/عزل نقش تکمیلی برای کاربران (سرچشمۀ چندنقشی).", BranchUp),

        new("roles.requested", "تغییر نقش درخواستی ثبت‌نام",
            "ویرایش یا حذف نقش درخواستی‌ای که کاربر در زمان ثبت‌نام انتخاب کرده.", HQ),

        new("branches.manage", "مدیریت شعب",
            "ساخت/ویرایش/غیرفعال‌سازی شعبه.", HQ),

        new("maktabs.manage", "مدیریت مکاتب",
            "گروه‌بندی شعبه‌ها در مکتب.", HQ),

        new("policies.manage", "سیاست‌های ستادی",
            "تعریف سیاست، ابلاغ به شعب و پایش اجرای شعبه.", HQ),

        new("policies.view", "مشاهدهٔ سیاست‌ها",
            "فهرست سیاست‌های فعال و ثبت اجرای شعبه.", Staff),

        new("training.reports", "گزارش‌های تربیتی دوره‌ای",
            "خلاصۀ ماهانه/فصلی و ارسال آن برای مدیران.", BranchUp),

        new("tarbiyati.records", "پروندۀ تربیتی و تعاملات",
            "ثبت مشاهدۀ رفتاری، تعامل و پیگیری‌های تربیتی.", Staff),

        new("feedback.view", "بازخورد خود",
            "ثبت بازخورد و دیدن وضعیت آن.", RoleNames.All),

        new("feedback.manage", "رسیدگی به بازخوردها",
            "همۀ بازخوردها، اولویت‌دهی، پاسخ و بستن حلقه.", HQ),

        new("system.settings", "تنظیمات سامانه",
            "پیکربندی‌های سطح سیستم و منابع مرجع.", new[] { RoleNames.Admin })
    };

    /// <summary>آیا این نقش آن توانایی را دارد؟</summary>
    public static bool Allows(string key, string? role) =>
        !string.IsNullOrWhiteSpace(role)
        && Capabilities.Any(c => c.Key == key && c.Roles.Contains(role));

    /// <summary>توانایی‌های یک کاربر چندنقش (اتحاد نقش‌های فعال).</summary>
    public static IReadOnlyList<RoleCapability> For(IEnumerable<string?> roles)
    {
        var set = (roles ?? Array.Empty<string?>())
            .Where(r => !string.IsNullOrWhiteSpace(r))
            .Select(r => r!)
            .ToHashSet();
        return Capabilities.Where(c => c.Roles.Any(set.Contains)).ToList();
    }

    /// <summary>ردیف نمایشی هر نقش برای ماتریس.</summary>
    public sealed record RoleColumn(string Value, string Label, bool NeedsBranch, string Scope);

    /// <summary>ستون‌های ماتریس با برچسب فارسی و توضیح دامنه.</summary>
    public static readonly IReadOnlyList<RoleColumn> Columns = new List<RoleColumn>
    {
        new(RoleNames.Admin, RoleNames.Label(RoleNames.Admin), false, "سراسر سامانه (بدون شعبه)"),
        new(RoleNames.Manager, RoleNames.Label(RoleNames.Manager), false, "سراسر سامانه (بدون شعبه)"),
        new(RoleNames.BranchManager, RoleNames.Label(RoleNames.BranchManager), false, "شعبه‌های خودش (چندشعبه، بدون سقف)"),
        new(RoleNames.BranchExecManager, RoleNames.Label(RoleNames.BranchExecManager), false, "شعبه‌های خودش (چندشعبه، بدون سقف)"),
        new(RoleNames.Evaluator, RoleNames.Label(RoleNames.Evaluator), false, "شعبه/مربیان تحت ارزیابی"),
        new(RoleNames.BrothersSkillsSupervisor, RoleNames.Label(RoleNames.BrothersSkillsSupervisor), false, "شعبه‌های پسرانه"),
        new(RoleNames.SistersSkillsSupervisor, RoleNames.Label(RoleNames.SistersSkillsSupervisor), false, "شعبه‌های دخترانه"),
        new(RoleNames.QuranOfficer, RoleNames.Label(RoleNames.QuranOfficer), false, "همۀ شعب (قرآن)"),
        new(RoleNames.QuranOfficerBrothers, RoleNames.Label(RoleNames.QuranOfficerBrothers), false, "شعبه‌های پسرانه (قرآن)"),
        new(RoleNames.QuranOfficerSisters, RoleNames.Label(RoleNames.QuranOfficerSisters), false, "شعبه‌های دخترانه (قرآن)"),
        new(RoleNames.Coach, RoleNames.Label(RoleNames.Coach), true, "دادهٔ خودش"),
        new(RoleNames.InstructorAssistant, RoleNames.Label(RoleNames.InstructorAssistant), true, "دادهٔ خودش"),
        new(RoleNames.CoachAssistant, RoleNames.Label(RoleNames.CoachAssistant), true, "دادهٔ خودش")
    };
}
