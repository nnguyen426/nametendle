using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Data;
using NameTendle.Api.Entities;
using NameTendle.Api.Models.GameSessions;
using NameTendle.Api.Models.Statistics;

namespace NameTendle.Api.Services;

public class StatisticsAggregationService
{
    private readonly NameTendleDbContext _dbContext;

    public StatisticsAggregationService(
        NameTendleDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task RecordCompletionAsync(
        GameSession session,
        short targetCount,
        CancellationToken cancellationToken)
    {
        EnsureTransaction();

        var completionMs = targetCount switch
        {
            StatisticsRules.NormalTargetCount =>
                session.NormalCompletionMs,

            StatisticsRules.HardTargetCount =>
                session.HardCompletionMs,

            _ => throw new ArgumentOutOfRangeException(
                nameof(targetCount))
        };

        if (completionMs is null)
        {
            throw new InvalidOperationException(
                "Cannot aggregate an unachieved milestone.");
        }

        var bucketIndex = StatisticsRules.GetBucketIndex(
            targetCount,
            completionMs.Value);

        await IncrementHistogramAsync(
            session.DailyChallengeId,
            targetCount,
            bucketIndex,
            cancellationToken);

        await IncrementAnswerStatisticsAsync(
            session,
            targetCount,
            cancellationToken);
    }

    public async Task RecordUnfinishedAsync(
        GameSession session,
        CancellationToken cancellationToken)
    {
        EnsureTransaction();

        if (session.Status is not (
            GameSessionStatus.GaveUp or
            GameSessionStatus.Expired))
        {
            throw new InvalidOperationException(
                "The session must be abandoned or expired.");
        }

        foreach (var targetCount in GetUnfinishedTargetCounts(session))
        {
            await IncrementUnfinishedAsync(
                session.DailyChallengeId,
                targetCount,
                1L,
                cancellationToken);
        }
    }

    public async Task RecordExpiredSessionsAsync(
        IReadOnlyList<GameSession> sessions,
        DateTimeOffset cutoff,
        CancellationToken cancellationToken)
    {
        EnsureTransaction();

        if (sessions.Any(session => session.ExpiresAt > cutoff))
        {
            throw new InvalidOperationException(
                "The cleanup batch contains an unexpired session.");
        }

        var unfinishedCounts = sessions
            .Where(session =>
                session.Status == GameSessionStatus.Active)
            .SelectMany(session =>
                GetUnfinishedTargetCounts(session)
                    .Select(targetCount => new
                    {
                        session.DailyChallengeId,
                        TargetCount = targetCount
                    }))
            .GroupBy(outcome => new
            {
                outcome.DailyChallengeId,
                outcome.TargetCount
            })
            .Select(group => new
            {
                group.Key.DailyChallengeId,
                group.Key.TargetCount,
                Increment = group.LongCount()
            })
            .OrderBy(outcome => outcome.DailyChallengeId)
            .ThenBy(outcome => outcome.TargetCount)
            .ToArray();

        foreach (var outcome in unfinishedCounts)
        {
            await IncrementUnfinishedAsync(
                outcome.DailyChallengeId,
                outcome.TargetCount,
                outcome.Increment,
                cancellationToken);
        }
    }

    private static IEnumerable<short> GetUnfinishedTargetCounts(
        GameSession session)
    {
        if (session.NormalCompletionMs is null)
        {
            yield return StatisticsRules.NormalTargetCount;
        }

        if (session.TargetCount ==
                StatisticsRules.HardTargetCount &&
            session.HardCompletionMs is null)
        {
            yield return StatisticsRules.HardTargetCount;
        }
    }

    private async Task IncrementHistogramAsync(
        int dailyChallengeId,
        short targetCount,
        short bucketIndex,
        CancellationToken cancellationToken)
    {
        await _dbContext.Database.ExecuteSqlInterpolatedAsync(
            $"""
            INSERT INTO completion_histogram_buckets (
                daily_challenge_id,
                target_count,
                bucket_index,
                completion_count
            )
            VALUES (
                {dailyChallengeId},
                {targetCount},
                {bucketIndex},
                1
            )
            ON CONFLICT (
                daily_challenge_id,
                target_count,
                bucket_index
            )
            DO UPDATE SET
                completion_count =
                    completion_histogram_buckets.completion_count + 1
            """,
            cancellationToken);
    }

    private async Task IncrementAnswerStatisticsAsync(
        GameSession session,
        short targetCount,
        CancellationToken cancellationToken)
    {
        var isNormal =
            targetCount == StatisticsRules.NormalTargetCount;

        long normalIncrement = isNormal ? 1 : 0;
        long hardIncrement = isNormal ? 0 : 1;

        var affectedRows =
            await _dbContext.Database.ExecuteSqlInterpolatedAsync(
                $"""
                WITH eligible_answers AS (
                    SELECT answer_id, position
                    FROM session_answers
                    WHERE session_id = {session.Id}
                      AND position <= {targetCount}
                )
                INSERT INTO answer_statistics (
                    daily_challenge_id,
                    challenge_id,
                    answer_id,
                    normal_count,
                    hard_count,
                    overall_count
                )
                SELECT
                    {session.DailyChallengeId},
                    {session.ChallengeId},
                    answer_id,
                    {normalIncrement},
                    {hardIncrement},
                    1
                FROM eligible_answers
                ORDER BY answer_id
                ON CONFLICT (daily_challenge_id, answer_id)
                DO UPDATE SET
                    normal_count =
                        answer_statistics.normal_count
                        + EXCLUDED.normal_count,
                    hard_count =
                        answer_statistics.hard_count
                        + EXCLUDED.hard_count,
                    overall_count =
                        answer_statistics.overall_count
                        + CASE
                            WHEN {targetCount} = 20
                                AND EXISTS (
                                    SELECT 1
                                    FROM eligible_answers AS eligible
                                    WHERE eligible.answer_id =
                                        EXCLUDED.answer_id
                                      AND eligible.position <= 10
                                )
                            THEN 0
                            ELSE 1
                          END
                """,
                cancellationToken);

        if (affectedRows != targetCount)
        {
            throw new InvalidOperationException(
                "The number of aggregated answers does not " +
                "match the completed milestone.");
        }
    }

    private async Task IncrementUnfinishedAsync(
        int dailyChallengeId,
        short targetCount,
        long increment,
        CancellationToken cancellationToken)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(
            increment);

        await _dbContext.Database.ExecuteSqlInterpolatedAsync(
            $"""
            INSERT INTO daily_outcome_statistics (
                daily_challenge_id,
                target_count,
                unfinished_count
            )
            VALUES (
                {dailyChallengeId},
                {targetCount},
                {increment}
            )
            ON CONFLICT (daily_challenge_id, target_count)
            DO UPDATE SET
                unfinished_count =
                    daily_outcome_statistics.unfinished_count
                    + EXCLUDED.unfinished_count
            """,
            cancellationToken);
    }

    private void EnsureTransaction()
    {
        if (_dbContext.Database.CurrentTransaction is null)
        {
            throw new InvalidOperationException(
                "Statistics aggregation requires an active " +
                "database transaction.");
        }
    }
}