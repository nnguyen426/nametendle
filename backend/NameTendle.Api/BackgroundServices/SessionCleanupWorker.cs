using NameTendle.Api.Services;

namespace NameTendle.Api.BackgroundServices;

public sealed class SessionCleanupWorker : BackgroundService
{
    private static readonly TimeSpan CleanupInterval = TimeSpan.FromHours(1);

    private const int BatchSize = 100;
    private const int MaxBatchesPerPass = 20;

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<SessionCleanupWorker> _logger;

    public SessionCleanupWorker(
        IServiceScopeFactory scopeFactory,
        TimeProvider timeProvider,
        ILogger<SessionCleanupWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _timeProvider = timeProvider;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(
        CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(
            CleanupInterval,
            _timeProvider);

        try
        {
            do
            {
                try
                {
                    await RunCleanupPassAsync(stoppingToken);
                }
                catch (Exception exception)
                    when (!stoppingToken.IsCancellationRequested)
                {
                    _logger.LogError(
                        exception,
                        "Session cleanup failed. " +
                        "Cleanup will be attempted again " +
                        "during the next scheduled pass.");
                }
            }
            while (await timer.WaitForNextTickAsync(
                stoppingToken));
        }
        catch (OperationCanceledException)
            when (stoppingToken.IsCancellationRequested)
        {
            // Normal application shutdown.
        }
    }

    private async Task RunCleanupPassAsync(
        CancellationToken cancellationToken)
    {
        var cutoff = _timeProvider.GetUtcNow();

        var totalDeleted = 0;

        for (var batch = 0;
             batch < MaxBatchesPerPass;
             batch++)
        {
            cancellationToken.ThrowIfCancellationRequested();

            await using var scope =
                _scopeFactory.CreateAsyncScope();

            var cleanupService = scope.ServiceProvider
                .GetRequiredService<SessionCleanupService>();

            var deletedCount =
                await cleanupService.CleanupBatchAsync(
                    BatchSize,
                    cutoff,
                    cancellationToken);

            totalDeleted += deletedCount;

            if (deletedCount < BatchSize)
            {
                break;
            }
        }

        _logger.LogInformation(
            "Session cleanup pass completed. " +
            "Deleted {DeletedCount} expired sessions.",
            totalDeleted);

        if (totalDeleted >= BatchSize * MaxBatchesPerPass)
        {
            _logger.LogWarning(
                "Session cleanup reached its batch limit. " +
                "Additional expired sessions may remain.");
        }
    }
}