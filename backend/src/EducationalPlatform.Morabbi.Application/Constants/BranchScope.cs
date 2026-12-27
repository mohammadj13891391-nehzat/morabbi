namespace EducationalPlatform.Morabbi.Application.Constants;

/// <summary>
/// دامنهٔ شعبه‌ای مؤثر یک کاربر — نتیجهٔ resolver متمرکز.
/// <para><b>null</b>  = دید سراسری (همهٔ شعبه‌ها؛ بدون فیلتر).</para>
/// <para><b>خالی</b> = هیچ (کاربر شعبه‌ای ندارد؛ هیچ ردیفی — نه سراسری).</para>
/// <para><b>مجموعه</b> = فقط این شعبه‌ها (مسئول شعبه/مدیر اجرایی می‌توانند چند شعبه داشته باشند).</para>
/// </summary>
/// <param name="Ids">null=سراسری؛ خالی=هیچ؛ وگرنه فهرست شعبه‌های مؤثر.</param>
public readonly record struct BranchScope(int[]? Ids)
{
    public bool IsGlobal => Ids is null;
    public bool IsNone => Ids is { Length: 0 };
    public IReadOnlyList<int> BranchIds => Ids ?? Array.Empty<int>();

    public static BranchScope Global => new(null);
    public static BranchScope None => new(Array.Empty<int>());
    public static BranchScope Of(params int[] ids) => new(ids.Distinct().ToArray());

    /// <summary>آیا یک شعبهٔ مشخص در دامنۀ ماست؟ (سراسری = همه.)</summary>
    public bool Contains(int branchId) => IsGlobal || (Ids is not null && Ids.Contains(branchId));

    /// <summary>به پارامتر قدیمیِ تک‌شعبه (برای سازگاری با امضا‌های فعلی).</summary>
    public int? SingleOrNull => IsNone ? null : (IsGlobal ? null : (BranchIds.Count == 1 ? BranchIds[0] : null));
}
