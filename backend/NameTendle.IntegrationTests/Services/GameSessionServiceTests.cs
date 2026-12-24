using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using NameTendle.Api.Dtos.GameSessions;
using NameTendle.Api.Dtos.Statistics;
using NameTendle.Api.Entities;
using NameTendle.Api.Models.GameSessions;
using NameTendle.Api.Services;
using NameTendle.IntegrationTests.Fixtures;
using NameTendle.IntegrationTests.Utilities;
using Npgsql;
using Xunit;

namespace NameTendle.IntegrationTests.Services;

public class GameSessionServiceTests :
    IClassFixture<PostgreSqlFixture>,
    IAsyncLifetime
{
    private readonly PostgreSqlFixture _fixture;

    private readonly ManualTimeProvider _clock =
        new(new DateTimeOffset(
            2026, 12, 9, 12, 0, 0,
            TimeSpan.Zero));

    public GameSessionServiceTests(
        PostgreSqlFixture fixture)
    {
        _fixture = fixture;
    }

    public async Task InitializeAsync()
    {
        await _fixture.ResetAsync();

        await using var dbContext =
            _fixture.CreateDbContext();

        var challenge = new Challenge
        {
            Prompt = "Test Challenge",
            ImportKey = "test-challenge"
        };

        dbContext.Challenges.Add(challenge);

        await dbContext.SaveChangesAsync();

        var answers = Enumerable.Range(1, 21)
            .Select(index => new Answer
            {
                ChallengeId = challenge.Id,
                DisplayName = AnswerText(index)
            })
            .ToArray();

        dbContext.Answers.AddRange(answers);

        await dbContext.SaveChangesAsync();

        var names = answers
            .Select(answer => new AnswerName
            {
                ChallengeId = challenge.Id,
                AnswerId = answer.Id,
                NormalizedName =
                    answer.DisplayName.ToLowerInvariant()
            })
            .ToList();

        // Alternative name for the first answer.
        names.Add(new AnswerName
        {
            ChallengeId = challenge.Id,
            AnswerId = answers[0].Id,
            NormalizedName = "alternate first"
        });

        dbContext.AnswerNames.AddRange(names);

        dbContext.DailyChallenges.Add(
            new DailyChallenge
            {
                ChallengeId = challenge.Id,
                Number = 1,
                ScheduledDate = new DateOnly(2026, 12, 9)
            });

        await dbContext.SaveChangesAsync();
    }

    public Task DisposeAsync()
    {
        return Task.CompletedTask;
    }

    [Fact]
    public async Task StartGameAsync_ValidChallenge_CreatesActiveSession()
    {
        var started = await StartAsync();

        Assert.Equal(1, started.ChallengeNumber);
        Assert.Equal("Test Challenge", started.Prompt);
        Assert.Equal(10, started.TargetCount);
        Assert.Equal(0L, started.ElapsedTimeMs);

        Assert.Equal(
            new DateOnly(2026, 12, 9),
            started.ScheduledDate);

        Assert.Equal(
            started.StartedAt.AddHours(24),
            started.ExpiresAt);

        var recovered = await WithServiceAsync(
            service => service.GetSessionAsync(
                started.SessionId,
                CancellationToken.None));

        Assert.Equal(
            SessionOperationOutcome.Success,
            recovered.Outcome);

        Assert.NotNull(recovered.Response);
        Assert.Equal("active", recovered.Response.SessionStatus);
        Assert.Empty(recovered.Response.AcceptedAnswers);
        Assert.Null(recovered.Response.NormalCompletionTimeMs);
        Assert.Null(recovered.Response.HardCompletionTimeMs);

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Single(
            await dbContext.GameSessions.ToListAsync());

        Assert.Empty(
            await dbContext.SessionAnswers.ToListAsync());

        var statisticsService = new StatisticsQueryService(
            dbContext,
            _clock);

        var statistics =
            await statisticsService.GetStatisticsAsync(
                started.SessionId,
                CancellationToken.None);

        Assert.Equal(
            SessionOperationOutcome.SessionNotFinished,
            statistics.Outcome);
    }

    [Fact]
    public async Task StartGameAsync_ScheduledStart_RejectsPrematureGameplay()
    {
        var createdAt = _clock.GetUtcNow();

        var started = await StartAsync(
            waitForStart: false);

        Assert.Equal(
            createdAt.AddSeconds(3),
            started.StartedAt);

        Assert.Equal(0L, started.ElapsedTimeMs);

        var prematureSubmission = await WithServiceAsync(
            service => service.SubmitAnswerAsync(
                started.SessionId,
                "Answer 01",
                CancellationToken.None));

        Assert.Equal(
            SessionOperationOutcome.SessionNotStarted,
            prematureSubmission.Outcome);

        var prematureGiveUp = await WithServiceAsync(
            service => service.GiveUpAsync(
                started.SessionId,
                CancellationToken.None));

        Assert.Equal(
            SessionOperationOutcome.SessionNotStarted,
            prematureGiveUp.Outcome);

        _clock.SetUtcNow(started.StartedAt);

        _clock.Advance(TimeSpan.FromSeconds(2));

        var submission = await SubmitAsync(
            started.SessionId,
            "Answer 01");

        Assert.Equal("correct", submission.Status);
        Assert.Equal(1, submission.CorrectCount);
        Assert.Equal(2_000L, submission.ElapsedTimeMs);

        Assert.Equal(
            2_000L,
            submission.AcceptedAnswers.Single().AcceptedElapsedTimeMs);
    }

    [Fact]
    public async Task SubmitAnswerAsync_ValidInvalidAndDuplicateInputs_UpdatesProgressCorrectly()
    {
        var started = await StartAsync();

        var correct = await SubmitAsync(
            started.SessionId,
            "alternate first");

        Assert.Equal("correct", correct.Status);
        Assert.Equal(1, correct.CorrectCount);

        var answer = Assert.Single(
            correct.AcceptedAnswers);

        Assert.Equal("Answer 01", answer.Name);
        Assert.Equal(1, answer.Position);

        var duplicate = await SubmitAsync(
            started.SessionId,
            "Answer 01");

        Assert.Equal("duplicate", duplicate.Status);
        Assert.Equal(1, duplicate.CorrectCount);

        var incorrect = await SubmitAsync(
            started.SessionId,
            "Completely unrelated");

        Assert.Equal("incorrect", incorrect.Status);
        Assert.Equal(1, incorrect.CorrectCount);

        var second = await SubmitAsync(
            started.SessionId,
            "Answer 02");

        Assert.Equal("correct", second.Status);
        Assert.Equal(2, second.CorrectCount);

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Equal(
            2,
            await dbContext.SessionAnswers.CountAsync());

        Assert.Empty(
            await dbContext.CompletionHistogramBuckets
                .ToListAsync());

        Assert.Empty(
            await dbContext.AnswerStatistics.ToListAsync());
    }

    [Fact]
    public async Task SubmitAnswerAsync_RecordsIndividualAnswerTimings()
    {
        var started = await StartAsync();

        _clock.Advance(TimeSpan.FromSeconds(2));

        await SubmitAsync(
            started.SessionId,
            "Answer 01");

        _clock.Advance(TimeSpan.FromSeconds(1));

        await SubmitAsync(
            started.SessionId,
            "Invalid answer");

        _clock.Advance(TimeSpan.FromSeconds(1));

        await SubmitAsync(
            started.SessionId,
            "Answer 01");

        _clock.Advance(TimeSpan.FromSeconds(2));

        var response = await SubmitAsync(
            started.SessionId,
            "Answer 02");

        Assert.Equal(2, response.CorrectCount);

        Assert.Equal(
            new long?[] { 2_000, 6_000 },
            response.AcceptedAnswers
                .Select(answer => answer.AcceptedElapsedTimeMs)
                .ToArray());

        var recovered = await WithServiceAsync(
            service => service.GetSessionAsync(
                started.SessionId,
                CancellationToken.None));

        Assert.NotNull(recovered.Response);

        Assert.Equal(
            response.AcceptedAnswers,
            recovered.Response.AcceptedAnswers);
    }

    [Fact]
    public async Task SubmitAnswerAsync_DatabaseLockDelay_DoesNotInflateCompletionTime()
    {
        var started = await StartAsync();

        await SubmitRangeAsync(
            started.SessionId,
            1,
            9);

        await using var lockingContext =
            _fixture.CreateDbContext();

        await using var transaction =
            await lockingContext.Database.BeginTransactionAsync();

        // Acquire the session's row lock before submitting
        // the final answer.
        var lockedSessions = await lockingContext.GameSessions
            .FromSql($"""
                SELECT *
                FROM game_sessions
                WHERE id = {started.SessionId}
                FOR UPDATE
                """)
            .ToListAsync();

        Assert.Single(lockedSessions);

        _clock.Advance(TimeSpan.FromSeconds(3));

        var pendingSubmission = SubmitAsync(
            started.SessionId,
            "Answer 10");

        // Simulate five additional seconds spent waiting
        // for the database lock to be released.
        _clock.Advance(TimeSpan.FromSeconds(5));

        await transaction.CommitAsync();

        var completed = await pendingSubmission;

        Assert.Equal("completed", completed.SessionStatus);
        Assert.Equal(10, completed.CorrectCount);

        Assert.Equal(30_000L, completed.NormalCompletionTimeMs);
        Assert.Equal(30_000L, completed.ElapsedTimeMs);

        Assert.Equal(
            30_000L,
            completed.AcceptedAnswers.Last().AcceptedElapsedTimeMs);
    }

    [Fact]
    public async Task SubmitAnswerAsync_NormalCompletion_RecordsStatisticsOnce()
    {
        var started = await StartAsync();

        var completed = await SubmitRangeAsync(
            started.SessionId,
            1,
            10);

        Assert.Equal("completed", completed.SessionStatus);
        Assert.Equal(10, completed.CorrectCount);
        Assert.Equal(30_000L, completed.NormalCompletionTimeMs);
        Assert.Null(completed.HardCompletionTimeMs);
        Assert.Equal(30_000L, completed.ElapsedTimeMs);
        Assert.NotNull(completed.FinishedAt);

        // Further submissions must not alter the result.
        _clock.Advance(TimeSpan.FromSeconds(10));

        var closed = await SubmitAsync(
            started.SessionId,
            "Answer 11");

        Assert.Equal("closed", closed.Status);
        Assert.Equal(10, closed.CorrectCount);
        Assert.Equal(30_000L, closed.ElapsedTimeMs);

        // Giving up after completion must not record a DNF.
        var giveUp = await WithServiceAsync(
            service => service.GiveUpAsync(
                started.SessionId,
                CancellationToken.None));

        Assert.Equal(
            SessionOperationOutcome.Success,
            giveUp.Outcome);

        Assert.NotNull(giveUp.Response);
        Assert.Equal("completed", giveUp.Response.SessionStatus);

        var stats = await GetStatisticsAsync(
            started.SessionId);

        Assert.Equal(15_000, stats.Normal.BucketSizeMs);
        Assert.Equal(30_000, stats.Hard.BucketSizeMs);

        Assert.Equal(1L, stats.Normal.CompletedCount);
        Assert.Equal(1L, stats.Normal.Counts[2]);
        Assert.Equal(0L, stats.Normal.UnfinishedCount);
        Assert.Equal(100m, stats.Normal.CompletionRatePercent);

        Assert.Equal(0L, stats.Hard.CompletedCount);
        Assert.Equal(0L, stats.Hard.UnfinishedCount);
        Assert.Null(stats.Hard.CompletionRatePercent);

        Assert.Equal(10, stats.AnswerPopularity.Count);

        Assert.All(stats.AnswerPopularity, popularity =>
        {
            Assert.Equal(1L, popularity.NormalCount);
            Assert.Equal(0L, popularity.HardCount);
            Assert.Equal(1L, popularity.OverallCount);
            Assert.Equal(100m, popularity.OverallPopularityPercent);
        });

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Equal(
            10,
            await dbContext.SessionAnswers.CountAsync());

        var bucket = Assert.Single(
            await dbContext.CompletionHistogramBuckets
                .ToListAsync());

        Assert.Equal(10, bucket.TargetCount);
        Assert.Equal(2, bucket.BucketIndex);
        Assert.Equal(1L, bucket.CompletionCount);

        Assert.Equal(
            10,
            await dbContext.AnswerStatistics.CountAsync());
    }

    [Fact]
    public async Task SubmitAnswerAsync_HardCompletion_RecordsBothMilestones()
    {
        var started = await StartAsync(20);

        var halfway = await SubmitRangeAsync(
            started.SessionId,
            1,
            10);

        Assert.Equal("active", halfway.SessionStatus);
        Assert.Equal(10, halfway.CorrectCount);
        Assert.Equal(30_000L, halfway.NormalCompletionTimeMs);
        Assert.Null(halfway.HardCompletionTimeMs);
        Assert.Null(halfway.FinishedAt);

        // The normal completion histogram is persisted,
        // but popularity waits until the session is finalized.
        await using (var dbContext =
            _fixture.CreateDbContext())
        {
            var normalBucket = Assert.Single(
                await dbContext.CompletionHistogramBuckets
                    .ToListAsync());

            Assert.Equal(10, normalBucket.TargetCount);
            Assert.Equal(2, normalBucket.BucketIndex);
            Assert.Equal(1L, normalBucket.CompletionCount);

            Assert.Empty(
                await dbContext.AnswerStatistics.ToListAsync());

            Assert.Empty(
                await dbContext.DailyOutcomeStatistics.ToListAsync());
        }

        var completed = await SubmitRangeAsync(
            started.SessionId,
            11,
            20);

        Assert.Equal("completed", completed.SessionStatus);
        Assert.Equal(20, completed.CorrectCount);
        Assert.Equal(30_000L, completed.NormalCompletionTimeMs);
        Assert.Equal(60_000L, completed.HardCompletionTimeMs);
        Assert.Equal(60_000L, completed.ElapsedTimeMs);

        var stats = await GetStatisticsAsync(
            started.SessionId);

        Assert.Equal(1L, stats.Normal.CompletedCount);
        Assert.Equal(1L, stats.Hard.CompletedCount);

        Assert.Equal(1L, stats.Normal.Counts[2]);
        Assert.Equal(1L, stats.Hard.Counts[2]);

        Assert.Equal(0L, stats.Normal.UnfinishedCount);
        Assert.Equal(0L, stats.Hard.UnfinishedCount);

        Assert.Equal(20, stats.AnswerPopularity.Count);

        Assert.All(stats.AnswerPopularity, popularity =>
        {
            Assert.Equal(0L, popularity.NormalCount);
            Assert.Equal(1L, popularity.HardCount);
            Assert.Equal(1L, popularity.OverallCount);

            Assert.Null(popularity.NormalPopularityPercent);
            Assert.Equal(100m, popularity.HardPopularityPercent);
            Assert.Equal(100m, popularity.OverallPopularityPercent);
        });

        await using var verificationContext =
            _fixture.CreateDbContext();

        Assert.Equal(
            20,
            await verificationContext.SessionAnswers
                .CountAsync());

        Assert.Equal(
            20,
            await verificationContext.AnswerStatistics
                .CountAsync());

        Assert.Equal(
            2,
            await verificationContext
                .CompletionHistogramBuckets.CountAsync());

        var outcome = Assert.Single(
            await verificationContext.DailyOutcomeStatistics
                .ToListAsync());

        Assert.Equal(20, outcome.TargetCount);
        Assert.Equal(1L, outcome.FinalizedSessionCount);
        Assert.Equal(0L, outcome.UnfinishedCount);
    }

    [Theory]
    [InlineData(10, 0, 1L, 0L)]
    [InlineData(10, 3, 1L, 0L)]
    [InlineData(20, 0, 1L, 1L)]
    [InlineData(20, 3, 1L, 1L)]
    [InlineData(20, 12, 0L, 1L)]
    public async Task GiveUpAsync_PartialGame_RecordsExpectedUnfinishedCounts(
        int targetCount,
        int correctCount,
        long expectedNormalUnfinished,
        long expectedHardUnfinished)
    {
        var started = await StartAsync(targetCount);

        if (correctCount > 0)
        {
            await SubmitRangeAsync(
                started.SessionId,
                1,
                correctCount);
        }

        var result = await WithServiceAsync(
            service => service.GiveUpAsync(
                started.SessionId,
                CancellationToken.None));

        Assert.Equal(
            SessionOperationOutcome.Success,
            result.Outcome);

        Assert.NotNull(result.Response);
        Assert.Equal("gave-up", result.Response.SessionStatus);
        Assert.Equal(correctCount, result.Response.CorrectCount);

        Assert.Null(result.Response.HardCompletionTimeMs);

        var expectedNormalCompletions =
            correctCount >= 10 ? 1L : 0L;

        if (correctCount >= 10)
        {
            Assert.Equal(
                30_000L,
                result.Response.NormalCompletionTimeMs);
        }
        else
        {
            Assert.Null(
                result.Response.NormalCompletionTimeMs);
        }

        // Repeating the request must not count a second DNF.
        await WithServiceAsync(
            service => service.GiveUpAsync(
                started.SessionId,
                CancellationToken.None));

        var stats = await GetStatisticsAsync(
            started.SessionId);

        Assert.Equal(
            expectedNormalUnfinished,
            stats.Normal.UnfinishedCount);

        Assert.Equal(
            expectedHardUnfinished,
            stats.Hard.UnfinishedCount);

        Assert.Equal(
            expectedNormalCompletions,
            stats.Normal.CompletedCount);

        Assert.Equal(0L, stats.Hard.CompletedCount);

        Assert.Equal(
            correctCount,
            stats.AnswerPopularity.Count);

        Assert.All(stats.AnswerPopularity, popularity =>
        {
            Assert.Equal(
                targetCount == 10 ? 1L : 0L,
                popularity.NormalCount);

            Assert.Equal(
                targetCount == 20 ? 1L : 0L,
                popularity.HardCount);

            Assert.Equal(1L, popularity.OverallCount);
            Assert.Equal(100m, popularity.OverallPopularityPercent);
        });

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Equal(
            correctCount,
            await dbContext.AnswerStatistics.CountAsync());

        var outcomes = await dbContext.DailyOutcomeStatistics
            .ToListAsync();

        Assert.Equal(
            1L,
            outcomes.Sum(outcome => outcome.FinalizedSessionCount));

        var finalizedOutcome = Assert.Single(
            outcomes,
            outcome => outcome.TargetCount == targetCount);

        Assert.Equal(1L, finalizedOutcome.FinalizedSessionCount);
    }

    [Fact]
    public async Task ExpiredSession_RejectsRequestsAndIsCleanedUp()
    {
        var completedGame = await StartAsync();

        await SubmitRangeAsync(
            completedGame.SessionId,
            1,
            10);

        var activeGame = await StartAsync(20);

        await SubmitRangeAsync(
            activeGame.SessionId,
            1,
            3);

        _clock.Advance(TimeSpan.FromHours(24));

        var submission = await WithServiceAsync(
            service => service.SubmitAnswerAsync(
                activeGame.SessionId,
                "Answer 04",
                CancellationToken.None));

        Assert.Equal(
            SessionOperationOutcome.SessionExpired,
            submission.Outcome);

        var recovery = await WithServiceAsync(
            service => service.GetSessionAsync(
                activeGame.SessionId,
                CancellationToken.None));

        Assert.Equal(
            SessionOperationOutcome.SessionExpired,
            recovery.Outcome);

        await using var dbContext =
            _fixture.CreateDbContext();

        var cleanupService = new SessionCleanupService(
            dbContext,
            new StatisticsAggregationService(dbContext));

        var deletedCount =
            await cleanupService.CleanupBatchAsync(
                100,
                _clock.GetUtcNow(),
                CancellationToken.None);

        Assert.Equal(2, deletedCount);

        Assert.Empty(
            await dbContext.GameSessions.ToListAsync());

        Assert.Empty(
            await dbContext.SessionAnswers.ToListAsync());

        var answerTimings = await dbContext.AnswerTimingStatistics
            .OrderBy(statistic => statistic.Position)
            .ToListAsync();

        Assert.Equal(10, answerTimings.Count);

        // Both games contributed to the first three positions.
        Assert.All(
            answerTimings.Take(3),
            timing =>
            {
                Assert.Equal(2L, timing.SampleCount);
                Assert.Equal(6_000L, timing.TotalIntervalMs);
            });

        // Only the completed normal-mode game contributed
        // to positions four through ten.
        Assert.All(
            answerTimings.Skip(3),
            timing =>
            {
                Assert.Equal(1L, timing.SampleCount);
                Assert.Equal(3_000L, timing.TotalIntervalMs);
            });

        var outcomes =
            await dbContext.DailyOutcomeStatistics
                .ToDictionaryAsync(
                    outcome => outcome.TargetCount,
                    outcome => outcome.UnfinishedCount);

        // Only the unfinished game contributes to DNF.
        Assert.Equal(1L, outcomes[10]);
        Assert.Equal(1L, outcomes[20]);

        var histogram = Assert.Single(
            await dbContext.CompletionHistogramBuckets
                .ToListAsync());

        Assert.Equal(1L, histogram.CompletionCount);

        // Historical aggregate statistics survive cleanup.
        // The expired hard-mode game contributes its three answers.
        var answerStatistics = await dbContext.AnswerStatistics
            .Include(statistic => statistic.Answer)
            .ToListAsync();

        Assert.Equal(10, answerStatistics.Count);

        Assert.All(answerStatistics, statistic =>
        {
            Assert.Equal(1L, statistic.NormalCount);
        });

        var sharedAnswer = Assert.Single(
            answerStatistics,
            statistic => statistic.Answer.DisplayName == "Answer 01");

        Assert.Equal(1L, sharedAnswer.NormalCount);
        Assert.Equal(1L, sharedAnswer.HardCount);
        Assert.Equal(2L, sharedAnswer.OverallCount);

        var normalOnlyAnswer = Assert.Single(
            answerStatistics,
            statistic => statistic.Answer.DisplayName == "Answer 04");

        Assert.Equal(1L, normalOnlyAnswer.NormalCount);
        Assert.Equal(0L, normalOnlyAnswer.HardCount);
        Assert.Equal(1L, normalOnlyAnswer.OverallCount);

        var finalizedCounts = await dbContext.DailyOutcomeStatistics
            .ToDictionaryAsync(
                outcome => outcome.TargetCount,
                outcome => outcome.FinalizedSessionCount);

        Assert.Equal(1L, finalizedCounts[10]);
        Assert.Equal(1L, finalizedCounts[20]);

        var secondCleanup =
            await cleanupService.CleanupBatchAsync(
                100,
                _clock.GetUtcNow(),
                CancellationToken.None);

        Assert.Equal(0, secondCleanup);
    }

    [Fact]
    public async Task Statistics_MultipleCompletedGames_AggregateCorrectly()
    {
        var first = await StartAsync();

        await SubmitRangeAsync(
            first.SessionId,
            1,
            10);

        var second = await StartAsync();

        await SubmitRangeAsync(
            second.SessionId,
            2,
            11);

        var stats = await GetStatisticsAsync(
            second.SessionId);

        Assert.Equal(2L, stats.Normal.CompletedCount);
        Assert.Equal(2L, stats.Normal.Counts[2]);

        Assert.Equal(5, stats.MostCommonAnswers.Count);
        Assert.Equal(5, stats.RarestAnswers.Count);

        var common = stats.AnswerPopularity.Single(
            answer => answer.Name == "Answer 02");

        Assert.Equal(2L, common.OverallCount);
        Assert.Equal(100m, common.OverallPopularityPercent);

        var uncommon = stats.AnswerPopularity.Single(
            answer => answer.Name == "Answer 11");

        Assert.Equal(1L, uncommon.OverallCount);
        Assert.Equal(50m, uncommon.OverallPopularityPercent);

        Assert.All(stats.MostCommonAnswers, answer =>
        {
            Assert.Equal(2L, answer.OverallCount);
        });

        var rarest = stats.RarestAnswers
            .Take(2)
            .ToArray();

        Assert.All(rarest, answer =>
        {
            Assert.Equal(1L, answer.OverallCount);
        });

        Assert.Contains(
            rarest,
            answer => answer.Name == "Answer 01");

        Assert.Contains(
            rarest,
            answer => answer.Name == "Answer 11");

        // Unsubmitted answers must not appear in rankings.
        Assert.All(stats.RarestAnswers, answer =>
        {
            Assert.True(answer.OverallCount > 0);
        });

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Equal(
            11,
            await dbContext.AnswerStatistics.CountAsync());
    }

    [Fact]
    public async Task Statistics_RecycledChallenge_KeepsDailyStatisticsSeparate()
    {
        var original = await StartAsync();

        await SubmitRangeAsync(
            original.SessionId,
            1,
            10);

        _clock.Advance(TimeSpan.FromDays(1));

        await using (var dbContext =
            _fixture.CreateDbContext())
        {
            var scheduler = new DailyChallengeScheduler(
                dbContext);

            var recycled = await scheduler.ScheduleAsync(
                new DateOnly(2026, 12, 10),
                new DateOnly(2026, 12, 9),
                CancellationToken.None);

            Assert.NotNull(recycled);
            Assert.Equal(2, recycled.Number);
        }

        var next = await StartAsync(
            targetCount: 10,
            challengeNumber: 2);

        await WithServiceAsync(
            service => service.GiveUpAsync(
                next.SessionId,
                CancellationToken.None));

        var stats = await GetStatisticsAsync(
            next.SessionId);

        Assert.Equal(2, stats.ChallengeNumber);
        Assert.Equal(0L, stats.Normal.CompletedCount);
        Assert.Equal(1L, stats.Normal.UnfinishedCount);
        Assert.Empty(stats.MostCommonAnswers);
        Assert.Empty(stats.RarestAnswers);

        await using var verificationContext =
            _fixture.CreateDbContext();

        // The original day's completion still exists.
        var originalBucket = Assert.Single(
            await verificationContext
                .CompletionHistogramBuckets.ToListAsync());

        Assert.Equal(1L, originalBucket.CompletionCount);

        var originalDay =
            await verificationContext.DailyChallenges
                .SingleAsync(challenge =>
                    challenge.Number == 1);

        Assert.Equal(
            originalDay.Id,
            originalBucket.DailyChallengeId);

        Assert.Equal(
            1,
            await verificationContext.Challenges.CountAsync());

        Assert.Equal(
            2,
            await verificationContext.DailyChallenges.CountAsync());
    }

    [Fact]
    public async Task SubmitAnswerAsync_ConcurrentDuplicates_AcceptsOnlyOnce()
    {
        var started = await StartAsync();

        var results = await ConcurrentOperations.RunAsync(
            () => SubmitAsync(
                started.SessionId,
                "Answer 01"),
            () => SubmitAsync(
                started.SessionId,
                "alternate first"));

        Assert.Single(
            results,
            result => result.Status == "correct");

        Assert.Single(
            results,
            result => result.Status == "duplicate");

        await using var dbContext =
            _fixture.CreateDbContext();

        var stored = Assert.Single(
            await dbContext.SessionAnswers.ToListAsync());

        Assert.Equal(started.SessionId, stored.SessionId);
        Assert.Equal(1, stored.Position);
    }

    [Fact]
    public async Task SubmitAnswerAsync_ConcurrentDistinctAnswers_AssignsUniquePositions()
    {
        var started = await StartAsync();

        var results = await ConcurrentOperations.RunAsync(
            () => SubmitAsync(
                started.SessionId,
                "Answer 01"),
            () => SubmitAsync(
                started.SessionId,
                "Answer 02"));

        Assert.All(results, result =>
            Assert.Equal("correct", result.Status));

        await using var dbContext =
            _fixture.CreateDbContext();

        var positions = await dbContext.SessionAnswers
            .OrderBy(answer => answer.Position)
            .Select(answer => answer.Position)
            .ToListAsync();

        Assert.Equal(
            new short[] { 1, 2 },
            positions);
    }

    [Fact]
    public async Task SubmitAnswerAsync_ConcurrentFinalAnswers_CompletesOnlyOnce()
    {
        var started = await StartAsync();

        await SubmitRangeAsync(
            started.SessionId,
            1,
            9);

        _clock.Advance(TimeSpan.FromSeconds(3));

        var results = await ConcurrentOperations.RunAsync(
            () => SubmitAsync(
                started.SessionId,
                "Answer 10"),
            () => SubmitAsync(
                started.SessionId,
                "Answer 11"));

        var completed = Assert.Single(
            results,
            result => result.Status == "correct");

        Assert.Equal(
            "completed",
            completed.SessionStatus);

        Assert.Single(
            results,
            result => result.Status == "closed");

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Equal(
            10,
            await dbContext.SessionAnswers.CountAsync());

        var bucket = Assert.Single(
            await dbContext.CompletionHistogramBuckets
                .ToListAsync());

        Assert.Equal(1L, bucket.CompletionCount);

        var statistics =
            await dbContext.AnswerStatistics.ToListAsync();

        Assert.Equal(10, statistics.Count);

        Assert.All(statistics, statistic =>
        {
            Assert.Equal(1L, statistic.NormalCount);
            Assert.Equal(1L, statistic.OverallCount);
        });

        var outcome = Assert.Single(
            await dbContext.DailyOutcomeStatistics.ToListAsync());

        Assert.Equal(10, outcome.TargetCount);
        Assert.Equal(1L, outcome.FinalizedSessionCount);
    }

    [Fact]
    public async Task SubmitAnswerAsync_ConcurrentCompletions_PreservesAllStatistics()
    {
        var first = await StartAsync();
        var second = await StartAsync();

        await SubmitRangeAsync(
            first.SessionId,
            1,
            9);

        await SubmitRangeAsync(
            second.SessionId,
            1,
            9);

        _clock.Advance(TimeSpan.FromSeconds(6));

        var results = await ConcurrentOperations.RunAsync(
            () => SubmitAsync(
                first.SessionId,
                "Answer 10"),
            () => SubmitAsync(
                second.SessionId,
                "Answer 10"));

        Assert.All(results, result =>
        {
            Assert.Equal("correct", result.Status);
            Assert.Equal("completed", result.SessionStatus);
            Assert.Equal(10, result.CorrectCount);
        });

        await using var dbContext =
            _fixture.CreateDbContext();

        var bucket = Assert.Single(
            await dbContext.CompletionHistogramBuckets
                .ToListAsync());

        Assert.Equal(2L, bucket.CompletionCount);

        var statistics =
            await dbContext.AnswerStatistics.ToListAsync();

        Assert.Equal(10, statistics.Count);

        Assert.All(statistics, statistic =>
        {
            Assert.Equal(2L, statistic.NormalCount);
            Assert.Equal(0L, statistic.HardCount);
            Assert.Equal(2L, statistic.OverallCount);
        });

        Assert.Equal(
            20,
            await dbContext.SessionAnswers.CountAsync());

        var outcome = Assert.Single(
            await dbContext.DailyOutcomeStatistics.ToListAsync());

        Assert.Equal(10, outcome.TargetCount);
        Assert.Equal(2L, outcome.FinalizedSessionCount);
    }

    [Fact]
    public async Task GiveUpAsync_ConcurrentRequests_RecordsUnfinishedOnlyOnce()
    {
        var started = await StartAsync(20);

        await SubmitRangeAsync(
            started.SessionId,
            1,
            2);

        var results = await ConcurrentOperations.RunAsync(
            () => WithServiceAsync(
                service => service.GiveUpAsync(
                    started.SessionId,
                    CancellationToken.None)),
            () => WithServiceAsync(
                service => service.GiveUpAsync(
                    started.SessionId,
                    CancellationToken.None)));

        Assert.All(results, result =>
        {
            Assert.Equal(
                SessionOperationOutcome.Success,
                result.Outcome);

            Assert.NotNull(result.Response);

            Assert.Equal(
                "gave-up",
                result.Response.SessionStatus);
        });

        await using var dbContext =
            _fixture.CreateDbContext();

        var outcomes =
            await dbContext.DailyOutcomeStatistics
                .ToDictionaryAsync(
                    outcome => outcome.TargetCount,
                    outcome => outcome.UnfinishedCount);

        Assert.Equal(2, outcomes.Count);
        Assert.Equal(1L, outcomes[10]);
        Assert.Equal(1L, outcomes[20]);

        Assert.Empty(
            await dbContext.CompletionHistogramBuckets
                .ToListAsync());

        var finalizedCounts = await dbContext.DailyOutcomeStatistics
            .ToDictionaryAsync(
                outcome => outcome.TargetCount,
                outcome => outcome.FinalizedSessionCount);

        Assert.Equal(0L, finalizedCounts[10]);
        Assert.Equal(1L, finalizedCounts[20]);

        var answerStatistics =
            await dbContext.AnswerStatistics.ToListAsync();

        Assert.Equal(2, answerStatistics.Count);

        Assert.All(answerStatistics, statistic =>
        {
            Assert.Equal(0L, statistic.NormalCount);
            Assert.Equal(1L, statistic.HardCount);
            Assert.Equal(1L, statistic.OverallCount);
        });
    }

    [Fact]
    public async Task SubmitAnswerAsync_AggregationFailure_RollsBackCompletion()
    {
        var started = await StartAsync();

        await SubmitRangeAsync(
            started.SessionId,
            1,
            9);

        _clock.Advance(TimeSpan.FromSeconds(3));

        await using var dbContext =
            _fixture.CreateDbContext();

        // Force the answer statistics insertion to fail.
        await dbContext.Database.ExecuteSqlRawAsync(
            """
            ALTER TABLE answer_statistics
            ADD CONSTRAINT ck_test_force_failure
            CHECK (normal_count + hard_count = 0);
            """);

        try
        {
            var exception =
                await Assert.ThrowsAsync<PostgresException>(
                    () => SubmitAsync(
                        started.SessionId,
                        "Answer 10"));

            Assert.Equal(
                PostgresErrorCodes.CheckViolation,
                exception.SqlState);

            Assert.Equal(
                "ck_test_force_failure",
                exception.ConstraintName);

            var session = await dbContext.GameSessions
                .AsNoTracking()
                .SingleAsync(session =>
                    session.Id == started.SessionId);

            Assert.Equal(
                GameSessionStatus.Active,
                session.Status);

            Assert.Null(session.NormalCompletionMs);
            Assert.Null(session.FinishedAt);

            Assert.Equal(
                9,
                await dbContext.SessionAnswers.CountAsync());

            Assert.Empty(
                await dbContext.CompletionHistogramBuckets
                    .ToListAsync());

            Assert.Empty(
                await dbContext.AnswerStatistics
                    .ToListAsync());
            
            Assert.Empty(
                await dbContext.DailyOutcomeStatistics
                    .ToListAsync());
        }
        finally
        {
            // Always restore the original test database schema.
            await dbContext.Database.ExecuteSqlRawAsync(
                """
                ALTER TABLE answer_statistics
                DROP CONSTRAINT ck_test_force_failure;
                """);
        }

        // The player should be able to retry successfully.
        var retried = await SubmitAsync(
            started.SessionId,
            "Answer 10");

        Assert.Equal("correct", retried.Status);
        Assert.Equal("completed", retried.SessionStatus);
        Assert.Equal(10, retried.CorrectCount);

        var bucket = Assert.Single(
            await dbContext.CompletionHistogramBuckets
                .AsNoTracking()
                .ToListAsync());

        Assert.Equal(1L, bucket.CompletionCount);

        var outcome = Assert.Single(
            await dbContext.DailyOutcomeStatistics
                .AsNoTracking()
                .ToListAsync());

        Assert.Equal(1L, outcome.FinalizedSessionCount);
    }

    [Fact]
    public async Task Statistics_MixedSessionOutcomes_UsesFinalizedSessionDenominators()
    {
        // Player A: completed normal mode.
        var normalCompleted = await StartAsync();

        await SubmitRangeAsync(
            normalCompleted.SessionId,
            1,
            10);

        // Player B: gives up with zero answers.
        var normalAbandoned = await StartAsync();

        await WithServiceAsync(
            service => service.GiveUpAsync(
                normalAbandoned.SessionId,
                CancellationToken.None));

        // Player C: gives up after reaching the normal milestone.
        var hardAbandoned = await StartAsync(20);

        await SubmitRangeAsync(
            hardAbandoned.SessionId,
            2,
            13);

        await WithServiceAsync(
            service => service.GiveUpAsync(
                hardAbandoned.SessionId,
                CancellationToken.None));

        // Player D: reaches the normal milestone,
        // but has not finalized their session.
        var hardActive = await StartAsync(20);

        await SubmitRangeAsync(
            hardActive.SessionId,
            1,
            10);

        var stats = await GetStatisticsAsync(
            hardAbandoned.SessionId);

        // Completion statistics remain milestone-based.
        Assert.Equal(3L, stats.Normal.CompletedCount);
        Assert.Equal(1L, stats.Normal.UnfinishedCount);

        Assert.Equal(0L, stats.Hard.CompletedCount);
        Assert.Equal(1L, stats.Hard.UnfinishedCount);

        // Answer 02 was submitted by one finalized normal
        // session and one finalized hard session.
        var sharedAnswer = Assert.Single(
            stats.AnswerPopularity,
            answer => answer.Name == "Answer 02");

        Assert.Equal(1L, sharedAnswer.NormalCount);
        Assert.Equal(1L, sharedAnswer.HardCount);
        Assert.Equal(2L, sharedAnswer.OverallCount);

        Assert.Equal(50m, sharedAnswer.NormalPopularityPercent);
        Assert.Equal(100m, sharedAnswer.HardPopularityPercent);
        Assert.Equal(66.67m, sharedAnswer.OverallPopularityPercent);

        // Answer 11 was submitted only by the hard-mode
        // player who gave up.
        var hardOnlyAnswer = Assert.Single(
            stats.AnswerPopularity,
            answer => answer.Name == "Answer 11");

        Assert.Equal(0L, hardOnlyAnswer.NormalCount);
        Assert.Equal(1L, hardOnlyAnswer.HardCount);
        Assert.Equal(1L, hardOnlyAnswer.OverallCount);

        Assert.Equal(0m, hardOnlyAnswer.NormalPopularityPercent);
        Assert.Equal(100m, hardOnlyAnswer.HardPopularityPercent);
        Assert.Equal(33.33m, hardOnlyAnswer.OverallPopularityPercent);

        // Rankings use the same finalized-session denominator.
        Assert.Equal(5, stats.MostCommonAnswers.Count);

        Assert.All(stats.MostCommonAnswers, answer =>
        {
            Assert.Equal(2L, answer.OverallCount);
            Assert.Equal(66.67m, answer.OverallPopularityPercent);
        });

        var rareAnswer = Assert.Single(
            stats.RarestAnswers,
            answer => answer.Name == "Answer 11");

        Assert.Equal(1L, rareAnswer.OverallCount);
        Assert.Equal(33.33m, rareAnswer.OverallPopularityPercent);

        Assert.All(stats.RarestAnswers, answer =>
            Assert.True(answer.OverallCount > 0));

        await using var dbContext =
            _fixture.CreateDbContext();

        var finalizedCounts = await dbContext.DailyOutcomeStatistics
            .ToDictionaryAsync(
                outcome => outcome.TargetCount,
                outcome => outcome.FinalizedSessionCount);

        Assert.Equal(2L, finalizedCounts[10]);
        Assert.Equal(1L, finalizedCounts[20]);
    }

    [Fact]
    public async Task Statistics_AnswerTimings_CombineModesAndExcludeCurrentPlayer()
    {
        // Player A completes normal mode at three
        // seconds per correct answer.
        var first = await StartAsync();

        await SubmitRangeAsync(
            first.SessionId,
            1,
            10);

        var initialStats = await GetStatisticsAsync(
            first.SessionId);

        Assert.Equal(20, initialStats.AnswerTimings.Count);

        // No other players have played yet.
        Assert.All(
            initialStats.AnswerTimings,
            timing =>
            {
                Assert.Null(timing.AverageIntervalMs);
                Assert.Equal(0L, timing.OtherPlayerCount);
            });

        // Player B completes hard mode, with an
        // excessively long interval before answer two.
        var second = await StartAsync(20);

        _clock.Advance(TimeSpan.FromSeconds(4));

        await SubmitAsync(
            second.SessionId,
            AnswerText(1));

        _clock.Advance(TimeSpan.FromMinutes(10));

        await SubmitAsync(
            second.SessionId,
            AnswerText(2));

        _clock.Advance(TimeSpan.FromSeconds(5));

        await SubmitAsync(
            second.SessionId,
            AnswerText(3));

        await SubmitRangeAsync(
            second.SessionId,
            4,
            20);

        // Player C gives up after two correct answers.
        var third = await StartAsync();

        _clock.Advance(TimeSpan.FromSeconds(7));

        await SubmitAsync(
            third.SessionId,
            AnswerText(1));

        _clock.Advance(TimeSpan.FromSeconds(6));

        await SubmitAsync(
            third.SessionId,
            AnswerText(2));

        await WithServiceAsync(
            service => service.GiveUpAsync(
                third.SessionId,
                CancellationToken.None));

        var stats = await GetStatisticsAsync(
            first.SessionId);

        Assert.Equal(20, stats.AnswerTimings.Count);

        var answerOne = stats.AnswerTimings[0];

        Assert.Equal("Answer 01", answerOne.PersonalAnswer);
        Assert.Equal(3_000L, answerOne.PersonalIntervalMs);
        Assert.Equal(5_500m, answerOne.AverageIntervalMs);
        Assert.Equal(2L, answerOne.OtherPlayerCount);

        // Player B's ten-minute interval is excluded.
        var answerTwo = stats.AnswerTimings[1];

        Assert.Equal(3_000L, answerTwo.PersonalIntervalMs);
        Assert.Equal(6_000m, answerTwo.AverageIntervalMs);
        Assert.Equal(1L, answerTwo.OtherPlayerCount);

        // Subsequent eligible intervals still contribute.
        Assert.Equal(
            5_000m,
            stats.AnswerTimings[2].AverageIntervalMs);

        // A normal-mode player can still see the
        // average for the later hard-mode answers.
        var answerEleven = stats.AnswerTimings[10];

        Assert.Null(answerEleven.PersonalAnswer);
        Assert.Null(answerEleven.PersonalIntervalMs);
        Assert.Equal(3_000m, answerEleven.AverageIntervalMs);
        Assert.Equal(1L, answerEleven.OtherPlayerCount);

        // The excluded interval remains available
        // in Player B's personal data.
        var hardStats = await GetStatisticsAsync(
            second.SessionId);

        var hardAnswerTwo = hardStats.AnswerTimings[1];

        Assert.Equal(
            600_000L,
            hardAnswerTwo.PersonalIntervalMs);

        Assert.Equal(
            4_500m,
            hardAnswerTwo.AverageIntervalMs);

        Assert.Equal(
            2L,
            hardAnswerTwo.OtherPlayerCount);
    }

    // Test helpers

    private static string AnswerText(int index)
    {
        return $"Answer {index:D2}";
    }

    private async Task<T> WithServiceAsync<T>(
        Func<GameSessionService, Task<T>> operation)
    {
        await using var dbContext =
            _fixture.CreateDbContext();

        using var memoryCache =
            new MemoryCache(new MemoryCacheOptions());

        var service = new GameSessionService(
            dbContext,
            _clock,
            new AnswerCatalogService(
                dbContext,
                memoryCache),
            new AnswerValidationService(),
            new StatisticsAggregationService(
                dbContext));

        return await operation(service);
    }

    private async Task<StartedGame> StartAsync(
        int targetCount = 10,
        int challengeNumber = 1,
        bool waitForStart = true)
    {
        var result = await WithServiceAsync(
            service => service.StartGameAsync(
                challengeNumber,
                targetCount,
                TimeZoneInfo.Utc,
                CancellationToken.None));

        Assert.NotNull(result);

        if (waitForStart)
        {
            _clock.SetUtcNow(result.StartedAt);
        }

        return result;
    }

    private async Task<SubmitAnswerResponse> SubmitAsync(
        Guid sessionId,
        string input)
    {
        var result = await WithServiceAsync(
            service => service.SubmitAnswerAsync(
                sessionId,
                input,
                CancellationToken.None));

        Assert.Equal(
            SessionOperationOutcome.Success,
            result.Outcome);

        Assert.NotNull(result.Response);

        return result.Response;
    }

    private async Task<SubmitAnswerResponse>
        SubmitRangeAsync(
            Guid sessionId,
            int first,
            int last)
    {
        SubmitAnswerResponse? response = null;

        for (var i = first; i <= last; i++)
        {
            _clock.Advance(TimeSpan.FromSeconds(3));

            response = await SubmitAsync(
                sessionId,
                AnswerText(i));

            Assert.Equal("correct", response.Status);
        }

        Assert.NotNull(response);

        return response;
    }

    private async Task<SessionStatisticsResponse>
        GetStatisticsAsync(Guid sessionId)
    {
        await using var dbContext =
            _fixture.CreateDbContext();

        var service = new StatisticsQueryService(
            dbContext,
            _clock);

        var result = await service.GetStatisticsAsync(
            sessionId,
            CancellationToken.None);

        Assert.Equal(
            SessionOperationOutcome.Success,
            result.Outcome);

        Assert.NotNull(result.Response);

        return result.Response;
    }
}