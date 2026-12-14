using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace EducationalPlatform.Morabbi.API.Jobs;

/// <summary>
/// خلاصهٔ هفتگی بازخورد را خودکار برای مدیران/مسئولین می‌فرستد.
/// هر چند ساعت یک‌بار بررسی می‌کند و بیش از یک ارسال در هر ۷ روز انجام نمی‌دهد.
/// </summary>
public class FeedbackDigestJob : BackgroundService
{
    private static readonly TimeSpan StartupDelay = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan CheckInterval = TimeSpan.FromHours(6);

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<FeedbackDigestJob> _logger;

    public FeedbackDigestJob(IServiceScopeFactory scopeFactory, ILogger<FeedbackDigestJob> logger)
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
                var feedback = scope.ServiceProvider.GetRequiredService<IFeedbackService>();
                if (await feedback.TrySendWeeklyDigestAsync())
                {
                    _logger.LogInformation("Weekly feedback digest sent.");
                }
            }
            catch (Exception ex)
            {
                // ارسال خلاصه نباید چرخۀ سرویس را متوقف کند.
                _logger.LogWarning(ex, "Weekly feedback digest failed.");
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
