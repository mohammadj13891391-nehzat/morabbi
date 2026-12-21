using EducationalPlatform.Morabbi.Application.DTOs;

namespace EducationalPlatform.Morabbi.Application.Interfaces;

public interface ITrainingReportService
{
    /// <summary>
    /// گزارش آماری تربیتی برای بازهٔ درخواستی. مدیران شعبه فقط شعبه‌های خودشان (چندشعبگی) را می‌بینند.
    /// </summary>
    /// <param name="branchIds">شعبه‌های درخواستی (null = سراسری).</param>
    /// <param name="actorBranchIds">شعبه‌های مدیر شعبه — خالی = «هیچ» (نه سراسری).</param>
    Task<TrainingReportDigestDto> GetDigestAsync(string period, int[]? branchIds, string actorRole, int[]? actorBranchIds);

    /// <summary>ارسال گزارش به مدیران/مسئولین شعبه (برای بازهٔ مشخص).</summary>
    Task<TrainingReportSendResult> SendDigestAsync(string period);

    /// <summary>ارسال خودکار بازه‌هایی که موعدشان رسیده (هفتگی/دو هفتگی/ماهانه).</summary>
    Task<int> TrySendScheduledAsync();
}
