using EducationalPlatform.Morabbi.Application.DTOs;

namespace EducationalPlatform.Morabbi.Application.Interfaces;

public interface ITrainingReportService
{
    /// <summary>گزارش آماری تربیتی برای بازهٔ درخواستی. مسئول شعبه فقط شعبهٔ خودش را می‌بیند.</summary>
    Task<TrainingReportDigestDto> GetDigestAsync(string period, int? branchId, string actorRole, int? actorBranchId);

    /// <summary>ارسال گزارش به مدیران/مسئولین شعبه (برای بازهٔ مشخص).</summary>
    Task<TrainingReportSendResult> SendDigestAsync(string period);

    /// <summary>ارسال خودکار بازه‌هایی که موعدشان رسیده (هفتگی/دو هفتگی/ماهانه).</summary>
    Task<int> TrySendScheduledAsync();
}
