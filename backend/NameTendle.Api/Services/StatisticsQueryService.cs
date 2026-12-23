using System.Data;
using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Data;
using NameTendle.Api.Dtos.GameSessions;
using NameTendle.Api.Dtos.Statistics;
using NameTendle.Api.Entities;
using NameTendle.Api.Models.GameSessions;
using NameTendle.Api.Models.Statistics;

namespace NameTendle.Api.Services;

public class StatisticsQueryService
{
    private const int RankedAnswerLimit = 5;

    private readonly NameTendleDbContext _dbContext;
    private readonly TimeProvider _timeProvider;

    public StatisticsQueryService(
        NameTendleDbContext dbContext,
        TimeProvider timeProvider)
    {
        _dbContext = dbContext;
        _timeProvider = timeProvider;
    }

    public async Task<SessionOperationResult<SessionStatisticsResponse>>
        GetStatisticsAsync(
            Guid sessionId,
            CancellationToken cancellationToken)
    {
        await using var transaction =
            await _dbContext.Database.BeginTransactionAsync(
                IsolationLevel.RepeatableRead,
                cancellationToken);

        var session = await _dbContext.GameSessions
            .AsSingleQuery()
            .Where(session => session.Id == sessionId)
            .Select(session => new
            {
                session.DailyChallengeId,
                session.DailyChallenge.Number,
                session.Status,
                session.ExpiresAt,

                AcceptedAnswers = session.AcceptedAnswers
                    .OrderBy(answer => answer.Position)
                    .Select(answer => new AcceptedAnswerResponse(
                        answer.AnswerId,
                        answer.Answer.DisplayName,
                        answer.Position,
                        answer.AcceptedElapsedTimeMs))
                    .ToList()
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (session is null)
        {
            return new SessionOperationResult<SessionStatisticsResponse>(
                SessionOperationOutcome.SessionNotFound);
        }

        if (_timeProvider.GetUtcNow() >= session.ExpiresAt ||
            session.Status == GameSessionStatus.Expired)
        {
            return new SessionOperationResult<SessionStatisticsResponse>(
                SessionOperationOutcome.SessionExpired);
        }

        if (session.Status == GameSessionStatus.Active)
        {
            return new SessionOperationResult<SessionStatisticsResponse>(
                SessionOperationOutcome.SessionNotFinished);
        }

        var histogramBuckets =
            await _dbContext.CompletionHistogramBuckets
                .AsNoTracking()
                .Where(bucket =>
                    bucket.DailyChallengeId ==
                        session.DailyChallengeId)
                .ToListAsync(cancellationToken);

        var outcomeStatistics =
            await _dbContext.DailyOutcomeStatistics
                .AsNoTracking()
                .Where(statistic =>
                    statistic.DailyChallengeId ==
                        session.DailyChallengeId)
                .ToDictionaryAsync(
                    statistic => statistic.TargetCount,
                    cancellationToken);

        var unfinishedCounts = outcomeStatistics
            .ToDictionary(
                entry => entry.Key,
                entry => entry.Value.UnfinishedCount);

        var finalizedNormalSessions =
            outcomeStatistics.GetValueOrDefault(
                StatisticsRules.NormalTargetCount)
                ?.FinalizedSessionCount ?? 0L;

        var finalizedHardSessions =
            outcomeStatistics.GetValueOrDefault(
                StatisticsRules.HardTargetCount)
                ?.FinalizedSessionCount ?? 0L;

        var totalFinalizedSessions =
            finalizedNormalSessions + finalizedHardSessions;

        var normalHistogram = BuildHistogram(
            StatisticsRules.NormalTargetCount,
            histogramBuckets,
            unfinishedCounts);

        var hardHistogram = BuildHistogram(
            StatisticsRules.HardTargetCount,
            histogramBuckets,
            unfinishedCounts);

        var acceptedAnswerIds = session.AcceptedAnswers
            .Select(answer => answer.Id)
            .ToArray();

        var answerStatistics =
            new Dictionary<int, AnswerStatistic>();

        if (acceptedAnswerIds.Length > 0)
        {
            answerStatistics = await _dbContext.AnswerStatistics
                .AsNoTracking()
                .Where(statistic =>
                    statistic.DailyChallengeId ==
                        session.DailyChallengeId &&
                    acceptedAnswerIds.Contains(
                        statistic.AnswerId))
                .ToDictionaryAsync(
                    statistic => statistic.AnswerId,
                    cancellationToken);
        }

        var answerPopularity = BuildAnswerPopularity(
            session.AcceptedAnswers,
            answerStatistics,
            finalizedNormalSessions,
            finalizedHardSessions);

        var mostCommonAnswers = await GetRankedAnswersAsync(
            session.DailyChallengeId,
            totalFinalizedSessions,
            mostCommon: true,
            cancellationToken: cancellationToken);

        var rarestAnswers = await GetRankedAnswersAsync(
            session.DailyChallengeId,
            totalFinalizedSessions,
            mostCommon: false,
            cancellationToken: cancellationToken);

        var timingStatistics =
            await _dbContext.AnswerTimingStatistics
                .AsNoTracking()
                .Where(statistic =>
                    statistic.DailyChallengeId ==
                        session.DailyChallengeId)
                .ToDictionaryAsync(
                    statistic => statistic.Position,
                    cancellationToken);

        var answerTimings = BuildAnswerTimings(
            session.AcceptedAnswers,
            timingStatistics);

        var response = new SessionStatisticsResponse(
            ChallengeNumber: session.Number,
            Normal: normalHistogram,
            Hard: hardHistogram,
            AnswerPopularity: answerPopularity,
            MostCommonAnswers: mostCommonAnswers,
            RarestAnswers: rarestAnswers,
            AnswerTimings: answerTimings);

        await transaction.CommitAsync(cancellationToken);

        return new SessionOperationResult<SessionStatisticsResponse>(
            SessionOperationOutcome.Success,
            response);
    }

    private async Task<IReadOnlyList<RankedAnswerResponse>> GetRankedAnswersAsync(
        int dailyChallengeId,
        long totalFinalizedSessions,
        bool mostCommon,
        CancellationToken cancellationToken)
    {
        var query = _dbContext.AnswerStatistics
            .AsNoTracking()
            .Where(statistic =>
                statistic.DailyChallengeId == dailyChallengeId &&
                statistic.NormalCount + statistic.HardCount > 0);

        var orderedQuery = mostCommon
            ? query.OrderByDescending(statistic =>
                statistic.NormalCount + statistic.HardCount)
            : query.OrderBy(statistic =>
                statistic.NormalCount + statistic.HardCount);

        var rows = await orderedQuery
            .ThenBy(_ => EF.Functions.Random())
            .ThenBy(statistic => statistic.AnswerId)
            .Take(RankedAnswerLimit)
            .Select(statistic => new
            {
                statistic.AnswerId,
                statistic.Answer.DisplayName,
                OverallCount =
                    statistic.NormalCount + statistic.HardCount
            })
            .ToListAsync(cancellationToken);

        var results = rows
            .Select(row => new RankedAnswerResponse(
                Id: row.AnswerId,
                Name: row.DisplayName,
                OverallCount: row.OverallCount,
                OverallPopularityPercent:
                    StatisticsRules.CalculatePercentage(
                        row.OverallCount,
                        totalFinalizedSessions)))
            .ToArray();

        return Array.AsReadOnly(results);
    }

    private static CompletionHistogramResponse BuildHistogram(
        short targetCount,
        IReadOnlyList<CompletionHistogramBucket> histogramBuckets,
        IReadOnlyDictionary<short, long> unfinishedCounts)
    {
        var counts =
            new long[StatisticsRules.HistogramBucketCount];

        foreach (var bucket in histogramBuckets)
        {
            if (bucket.TargetCount == targetCount)
            {
                counts[bucket.BucketIndex] =
                    bucket.CompletionCount;
            }
        }

        var unfinishedCount =
            unfinishedCounts.GetValueOrDefault(
                targetCount);

        return new CompletionHistogramResponse(
            TargetCount: targetCount,
            BucketSizeMs:
                StatisticsRules.GetBucketSizeMs(targetCount),
            Counts: Array.AsReadOnly(counts),
            UnfinishedCount: unfinishedCount);
    }

    private static IReadOnlyList<AnswerPopularityResponse>
        BuildAnswerPopularity(
            IReadOnlyList<AcceptedAnswerResponse> acceptedAnswers,
            IReadOnlyDictionary<int, AnswerStatistic> statistics,
            long finalizedNormalSessions,
            long finalizedHardSessions)
    {
        var totalFinalizedSessions =
            finalizedNormalSessions + finalizedHardSessions;

        var results =
            new List<AnswerPopularityResponse>(
                acceptedAnswers.Count);

        foreach (var answer in acceptedAnswers)
        {
            statistics.TryGetValue(
                answer.Id,
                out var statistic);

            var normalCount = statistic?.NormalCount ?? 0L;
            var hardCount = statistic?.HardCount ?? 0L;
            var overallCount = statistic?.OverallCount ?? 0L;

            results.Add(new AnswerPopularityResponse(
                Id: answer.Id,
                Name: answer.Name,
                Position: answer.Position,
                NormalCount: normalCount,
                HardCount: hardCount,
                OverallCount: overallCount,
                NormalPopularityPercent:
                    StatisticsRules.CalculatePercentage(
                        normalCount,
                        finalizedNormalSessions),
                HardPopularityPercent:
                    StatisticsRules.CalculatePercentage(
                        hardCount,
                        finalizedHardSessions),
                OverallPopularityPercent:
                    StatisticsRules.CalculatePercentage(
                        overallCount,
                        totalFinalizedSessions)));
        }

        return results.AsReadOnly();
    }

    private static IReadOnlyList<AnswerTimingResponse>
        BuildAnswerTimings(
            IReadOnlyList<AcceptedAnswerResponse> acceptedAnswers,
            IReadOnlyDictionary<short, AnswerTimingStatistic> statistics)
    {
        var answersByPosition = acceptedAnswers
            .ToDictionary(answer => answer.Position);

        var results = new List<AnswerTimingResponse>(
            StatisticsRules.HardTargetCount);

        for (
            short position = 1;
            position <= StatisticsRules.HardTargetCount;
            position++)
        {
            answersByPosition.TryGetValue(
                position,
                out var answer);

            long? personalIntervalMs = null;

            if (answer?.AcceptedElapsedTimeMs is long elapsedMs)
            {
                long? previousElapsedMs = position == 1
                    ? 0L
                    : answersByPosition
                        .GetValueOrDefault((short)(position - 1))
                        ?.AcceptedElapsedTimeMs;

                if (
                    previousElapsedMs.HasValue &&
                    elapsedMs >= previousElapsedMs.Value)
                {
                    personalIntervalMs =
                        elapsedMs - previousElapsedMs.Value;
                }
            }

            statistics.TryGetValue(
                position,
                out var statistic);

            var totalIntervalMs =
                statistic?.TotalIntervalMs ?? 0L;

            var sampleCount =
                statistic?.SampleCount ?? 0L;

            // Exclude the current player's contribution
            // only if their interval was eligible.
            if (
                personalIntervalMs is long intervalMs &&
                intervalMs >= 0 &&
                intervalMs <
                    StatisticsRules.MaximumEligibleAnswerIntervalMs &&
                sampleCount > 0)
            {
                totalIntervalMs -= intervalMs;
                sampleCount--;
            }

            decimal? averageIntervalMs = sampleCount > 0
                ? (decimal)totalIntervalMs / sampleCount
                : null;

            results.Add(new AnswerTimingResponse(
                Position: position,
                PersonalAnswer: answer?.Name,
                PersonalIntervalMs: personalIntervalMs,
                AverageIntervalMs: averageIntervalMs,
                OtherPlayerCount: sampleCount));
        }

        return results.AsReadOnly();
    }
}