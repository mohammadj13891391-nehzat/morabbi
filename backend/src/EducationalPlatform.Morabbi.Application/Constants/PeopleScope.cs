using EducationalPlatform.Morabbi.Application.Constants;
using EducationalPlatform.Morabbi.Domain.Entities;

namespace EducationalPlatform.Morabbi.Application.Constants;

/// <summary>
/// دامنهٔ دسترسی به داده‌های «افراد/حضور‌غیاب» — ساخت از <see cref="BranchScope"/>ِ
/// کاربر جاری:
/// <see cref="AllBranches"/> برای دید سراسری (کادر مرکزی، با فیلتر اختیاری
/// <see cref="BranchFilter"/>: null = همه، 0 = «بدون تخصیص»، وگرنه آن شعبه)؛
/// وگرنه فقط <see cref="BranchIds"/> — اگر خالی باشد، دامنه «هیچ» است.
/// </summary>
public sealed record PeopleScope
{
    /// <summary>دید سراسری است (کادر مرکزی)؟</summary>
    public bool AllBranches { get; init; }

    /// <summary>شعبه‌های مؤثرِ کاربر (برای دید غیرسراسری).</summary>
    public IReadOnlyList<int> BranchIds { get; init; } = Array.Empty<int>();

    /// <summary>فیلتر اختیاری برای کادر سراسری: null=همه، 0=بدون تخصیص، وگرنه همان شعبه.</summary>
    public int? BranchFilter { get; init; }

    public static PeopleScope From(BranchScope scope, int? branchFilter = null) =>
        new()
        {
            AllBranches = scope.IsGlobal,
            BranchIds = scope.IsGlobal ? Array.Empty<int>() : scope.BranchIds,
            BranchFilter = scope.IsGlobal ? branchFilter : null
        };

    public static PeopleScope None => new() { AllBranches = false, BranchIds = Array.Empty<int>() };
}
