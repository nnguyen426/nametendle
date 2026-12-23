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
    }

    public async Task RecordFinalizedSessionAsync(
        GameSession session,
        CancellationToken cancellationToken)
    {
        EnsureTransaction();

        if (session.Status is not (
            GameSessionStatus.Completed or
            GameSessionStatus.GaveUp))
        {
            throw new InvalidOperationException(
                "The session must be finalized.");
        }

        await RecordFinalizedSessionsAsync(
            [session],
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

        var activeSessions = sessions
            .Where(session =>
                session.Status == GameSessionStatus.Active)
            .ToArray();

        var unfinishedCounts = activeSessions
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

        await RecordFinalizedSessionsAsync(
            activeSessions,
            cancellationToken);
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

    private async Task RecordFinalizedSessionsAsync(
        IReadOnlyList<GameSession> sessions,
        CancellationToken cancellationToken)
    {
        EnsureTransaction();

        if (sessions.Count == 0)
        {
            return;
        }

        var finalizedCounts = sessions
            .GroupBy(session => new
            {
                session.DailyChallengeId,
                session.TargetCount
            })
            .Select(group => new
            {
                group.Key.DailyChallengeId,
                group.Key.TargetCount,
                Increment = group.LongCount()
            })
            .OrderBy(group => group.DailyChallengeId)
            .ThenBy(group => group.TargetCount)
            .ToArray();

        foreach (var outcome in finalizedCounts)
        {
            await IncrementFinalizedSessionCountAsync(
                outcome.DailyChallengeId,
                outcome.TargetCount,
                outcome.Increment,
                cancellationToken);
        }

        var sessionIds = sessions
            .Select(session => session.Id)
            .ToArray();

        await _dbContext.Database.ExecuteSqlInterpolatedAsync(
            $"""
            INSERT INTO answer_statistics (
                daily_challenge_id,
                challenge_id,
                answer_id,
                normal_count,
                hard_count
            )
            SELECT
                gs.daily_challenge_id,
                gs.challenge_id,
                sa.answer_id,
                COUNT(*) FILTER (
                    WHERE gs.target_count =
                        {StatisticsRules.NormalTargetCount}
                ),
                COUNT(*) FILTER (
                    WHERE gs.target_count =
                        {StatisticsRules.HardTargetCount}
                )
            FROM game_sessions AS gs
            INNER JOIN session_answers AS sa
                ON sa.session_id = gs.id
            WHERE gs.id = ANY({sessionIds})
            GROUP BY
                gs.daily_challenge_id,
                gs.challenge_id,
                sa.answer_id
            ORDER BY
                gs.daily_challenge_id,
                sa.answer_id
            ON CONFLICT (daily_challenge_id, answer_id)
            DO UPDATE SET
                normal_count =
                    answer_statistics.normal_count
                    + EXCLUDED.normal_count,
                hard_count =
                    answer_statistics.hard_count
                    + EXCLUDED.hard_count
            """,
            cancellationToken);

        await RecordAnswerTimingStatisticsAsync(
            sessionIds,
            cancellationToken);
    }

    private async Task RecordAnswerTimingStatisticsAsync(
        Guid[] sessionIds,
        CancellationToken cancellationToken)
    {
        await _dbContext.Database.ExecuteSqlInterpolatedAsync(
            $"""
            WITH answer_intervals AS (
                SELECT
                    gs.daily_challenge_id,
                    sa.position,
                    sa.accepted_elapsed_time_ms -
                        LAG(
                            sa.accepted_elapsed_time_ms,
                            1,
                            0::bigint
                        ) OVER (
                            PARTITION BY sa.session_id
                            ORDER BY sa.position
                        ) AS interval_ms
                FROM game_sessions AS gs
                INNER JOIN session_answers AS sa
                    ON sa.session_id = gs.id
                WHERE gs.id = ANY({sessionIds})
            )
            INSERT INTO answer_timing_statistics (
                daily_challenge_id,
                position,
                total_interval_ms,
                sample_count
            )
            SELECT
                daily_challenge_id,
                position,
                SUM(interval_ms)::bigint,
                COUNT(*)
            FROM answer_intervals
            WHERE interval_ms >= 0
                AND interval_ms < {StatisticsRules.MaximumEligibleAnswerIntervalMs}
            GROUP BY
                daily_challenge_id,
                position
            ORDER BY
                daily_challenge_id,
                position
            ON CONFLICT (daily_challenge_id, position)
            DO UPDATE SET
                total_interval_ms =
                    answer_timing_statistics.total_interval_ms
                    + EXCLUDED.total_interval_ms,
                sample_count =
                    answer_timing_statistics.sample_count
                    + EXCLUDED.sample_count
            """,
            cancellationToken);
    }

    private async Task IncrementFinalizedSessionCountAsync(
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
                finalized_session_count
            )
            VALUES (
                {dailyChallengeId},
                {targetCount},
                {increment}
            )
            ON CONFLICT (daily_challenge_id, target_count)
            DO UPDATE SET
                finalized_session_count =
                    daily_outcome_statistics.finalized_session_count
                    + EXCLUDED.finalized_session_count
            """,
            cancellationToken);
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