using EducationalPlatform.Morabbi.Application.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace EducationalPlatform.Morabbi.API.Jobs;

/// <summary>
/// یادآوری ۵ و ۳ روز قبل از رویدادهای تقویم (اردو، مناسبت، جلسه).
/// روزی یک‌بار بررسی می‌کند و هر یادآوری فقط یک‌بار ارسال می‌شود.
/// </summary>
public class CalendarReminderJob : BackgroundService
{
    private static readonly TimeSpan StartupDelay = TimeSpan.FromMinutes(2);
    private static readonly TimeSpan CheckInterval = TimeSpan.FromHours(12);

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<CalendarReminderJob> _logger;

    public CalendarReminderJob(IServiceScopeFactory scopeFactory, ILogger<CalendarReminderJob> logger)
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
                var calendar = scope.ServiceProvider.GetRequiredService<ICalendarService>();
                var sent = await calendar.SendRemindersAsync();
                if (sent > 0)
                {
                    _logger.LogInformation("Sent {Count} calendar reminder(s).", sent);
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Calendar reminder job failed.");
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