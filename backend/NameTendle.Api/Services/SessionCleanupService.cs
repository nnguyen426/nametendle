using System.Data;
using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Data;

namespace NameTendle.Api.Services;

public class SessionCleanupService
{
    private readonly NameTendleDbContext _dbContext;

    private readonly StatisticsAggregationService
        _statisticsAggregationService;

    public SessionCleanupService(
        NameTendleDbContext dbContext,
        StatisticsAggregationService statisticsAggregationService)
    {
        _dbContext = dbContext;
        _statisticsAggregationService =
            statisticsAggregationService;
    }

    public async Task<int> CleanupBatchAsync(
        int batchSize,
        DateTimeOffset cutoff,
        CancellationToken cancellationToken)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(
            batchSize);

        await using var transaction =
            await _dbContext.Database.BeginTransactionAsync(
                IsolationLevel.ReadCommitted,
                cancellationToken);

        var expiredSessions = await _dbContext.GameSessions
            .FromSql($"""
                SELECT *
                FROM game_sessions
                WHERE expires_at <= {cutoff}
                ORDER BY expires_at, id
                LIMIT {batchSize}
                FOR UPDATE SKIP LOCKED
                """)
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        if (expiredSessions.Count == 0)
        {
            await transaction.CommitAsync(cancellationToken);

            return 0;
        }

        await _statisticsAggregationService
            .RecordExpiredSessionsAsync(
                expiredSessions,
                cutoff,
                cancellationToken);

        var sessionIds = expiredSessions
            .Select(session => session.Id)
            .ToArray();

        var deletedCount = await _dbContext.GameSessions
            .Where(session => sessionIds.Contains(session.Id))
            .ExecuteDeleteAsync(cancellationToken);

        if (deletedCount != expiredSessions.Count)
        {
            throw new InvalidOperationException(
                "The number of deleted sessions does not " +
                "match the locked cleanup batch.");
        }

        await transaction.CommitAsync(cancellationToken);

        return deletedCount;
    }
}