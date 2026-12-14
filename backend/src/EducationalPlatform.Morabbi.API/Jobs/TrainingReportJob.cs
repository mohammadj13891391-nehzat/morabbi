using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace EducationalPlatform.Morabbi.API.Jobs;

/// <summary>
/// ارسال خودکار گزارش آماری تربیتی (هفتگی/دو هفتگی/ماهانه) به مدیر و مسئول شعبه.
/// </summary>
public class TrainingReportJob : BackgroundService
{
    private static readonly TimeSpan StartupDelay = TimeSpan.FromMinutes(6);
    private static readonly TimeSpan CheckInterval = TimeSpan.FromHours(6);

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<TrainingReportJob> _logger;

    public TrainingReportJob(IServiceScopeFactory scopeFactory, ILogger<TrainingReportJob> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(StartupDelay, stoppingToken);
        }
        catch (OperationCanceledException)
        {
            return;
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var reports = scope.ServiceProvider.GetRequiredService<ITrainingReportService>();
                var sent = await reports.TrySendScheduledAsync();
                if (sent > 0)
                {
                    _logger.LogInformation("Training report digest sent ({Count} period(s)).", sent);
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Training report digest failed.");
            }

            try
            {
                await Task.Delay(CheckInterval, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }
}
