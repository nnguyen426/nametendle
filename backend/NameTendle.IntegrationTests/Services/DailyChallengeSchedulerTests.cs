using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Dtos;
using NameTendle.Api.Entities;
using NameTendle.Api.Services;
using NameTendle.IntegrationTests.Fixtures;
using NameTendle.IntegrationTests.Utilities;
using Xunit;

namespace NameTendle.IntegrationTests.Services;

public class DailyChallengeSchedulerTests :
    IClassFixture<PostgreSqlFixture>,
    IAsyncLifetime
{
    private readonly PostgreSqlFixture _fixture;

    private static readonly DateOnly FirstDate =
        new(2026, 12, 9);

    public DailyChallengeSchedulerTests(
        PostgreSqlFixture fixture)
    {
        _fixture = fixture;
    }

    public Task InitializeAsync()
    {
        return _fixture.ResetAsync();
    }

    public Task DisposeAsync()
    {
        return Task.CompletedTask;
    }

    [Fact]
    public async Task ScheduleAsync_EmptyCatalog_ReturnsNull()
    {
        await using var dbContext =
            _fixture.CreateDbContext();

        var scheduler = new DailyChallengeScheduler(
            dbContext);

        var result = await scheduler.ScheduleAsync(
            FirstDate,
            FirstDate,
            CancellationToken.None);

        Assert.Null(result);

        Assert.Empty(
            await dbContext.DailyChallenges.ToListAsync());
    }

    [Fact]
    public async Task ScheduleAsync_FirstRequest_CreatesChallenge()
    {
        var challengeIds = await SeedChallengesAsync(1);

        await using var dbContext =
            _fixture.CreateDbContext();

        var scheduler = new DailyChallengeScheduler(
            dbContext);

        var result = await scheduler.ScheduleAsync(
            FirstDate,
            FirstDate,
            CancellationToken.None);

        Assert.NotNull(result);
        Assert.Equal(1, result.Number);
        Assert.Equal(FirstDate, result.ScheduledDate);

        var scheduled = Assert.Single(
            await dbContext.DailyChallenges.ToListAsync());

        Assert.Equal(
            challengeIds[0],
            scheduled.ChallengeId);

        Assert.Equal(1, scheduled.Number);
        Assert.Equal(FirstDate, scheduled.ScheduledDate);
    }

    [Fact]
    public async Task ScheduleAsync_ExistingDate_ReturnsSameChallenge()
    {
        await SeedChallengesAsync(3);

        await using var dbContext =
            _fixture.CreateDbContext();

        var scheduler = new DailyChallengeScheduler(
            dbContext);

        var first = await scheduler.ScheduleAsync(
            FirstDate,
            FirstDate,
            CancellationToken.None);

        var second = await scheduler.ScheduleAsync(
            FirstDate,
            FirstDate,
            CancellationToken.None);

        Assert.NotNull(first);
        Assert.Equal(first, second);

        Assert.Equal(
            1,
            await dbContext.DailyChallenges.CountAsync());
    }

    [Fact]
    public async Task ScheduleAsync_UnusedChallengesExist_AvoidsRecycling()
    {
        var challengeIds = await SeedChallengesAsync(3);

        await SeedScheduleAsync(
            (challengeIds[0], FirstDate));

        await using var dbContext =
            _fixture.CreateDbContext();

        var scheduler = new DailyChallengeScheduler(
            dbContext);

        await scheduler.ScheduleAsync(
            FirstDate.AddDays(1),
            FirstDate,
            CancellationToken.None);

        await scheduler.ScheduleAsync(
            FirstDate.AddDays(2),
            FirstDate,
            CancellationToken.None);

        var scheduled = await dbContext.DailyChallenges
            .OrderBy(challenge => challenge.Number)
            .ToListAsync();

        Assert.Equal(3, scheduled.Count);

        Assert.Equal(
            3,
            scheduled.Select(challenge =>
                challenge.ChallengeId)
                .Distinct()
                .Count());
    }

    [Fact]
    public async Task ScheduleAsync_ExhaustedCatalog_ReusesLeastRecentlyScheduled()
    {
        var challengeIds = await SeedChallengesAsync(3);

        await SeedScheduleAsync(
            (challengeIds[0], FirstDate),
            (challengeIds[1], FirstDate.AddDays(1)),
            (challengeIds[0], FirstDate.AddDays(2)),
            (challengeIds[2], FirstDate.AddDays(3)));

        await using var dbContext =
            _fixture.CreateDbContext();

        var scheduler = new DailyChallengeScheduler(
            dbContext);

        var result = await scheduler.ScheduleAsync(
            FirstDate.AddDays(4),
            FirstDate,
            CancellationToken.None);

        Assert.NotNull(result);
        Assert.Equal(5, result.Number);

        var scheduled = await dbContext.DailyChallenges
            .SingleAsync(challenge =>
                challenge.Number == 5);

        Assert.Equal(
            challengeIds[1],
            scheduled.ChallengeId);
    }

    [Fact]
    public async Task ScheduleAsync_NewlyImportedChallenge_TakesPriority()
    {
        var challengeIds = await SeedChallengesAsync(2);

        await SeedScheduleAsync(
            (challengeIds[0], FirstDate),
            (challengeIds[1], FirstDate.AddDays(1)),
            (challengeIds[0], FirstDate.AddDays(2)));

        var newChallengeIds =
            await SeedChallengesAsync(1);

        await using var dbContext =
            _fixture.CreateDbContext();

        var scheduler = new DailyChallengeScheduler(
            dbContext);

        var result = await scheduler.ScheduleAsync(
            FirstDate.AddDays(3),
            FirstDate,
            CancellationToken.None);

        Assert.NotNull(result);
        Assert.Equal(4, result.Number);

        var scheduled = await dbContext.DailyChallenges
            .SingleAsync(challenge =>
                challenge.Number == 4);

        Assert.Equal(
            newChallengeIds[0],
            scheduled.ChallengeId);
    }

    [Fact]
    public async Task ScheduleAsync_LaterDateRequestedFirst_SchedulesChronologically()
    {
        await SeedChallengesAsync(3);

        await using var dbContext =
            _fixture.CreateDbContext();

        var scheduler = new DailyChallengeScheduler(
            dbContext);

        var later = await scheduler.ScheduleAsync(
            FirstDate.AddDays(1),
            FirstDate,
            CancellationToken.None);

        var earlier = await scheduler.ScheduleAsync(
            FirstDate,
            FirstDate,
            CancellationToken.None);

        Assert.NotNull(later);
        Assert.NotNull(earlier);

        Assert.Equal(1, earlier.Number);
        Assert.Equal(2, later.Number);

        Assert.Equal(
            FirstDate,
            earlier.ScheduledDate);

        Assert.Equal(
            FirstDate.AddDays(1),
            later.ScheduledDate);

        Assert.Equal(
            2,
            await dbContext.DailyChallenges.CountAsync());
    }

    [Fact]
    public async Task ScheduleAsync_SkippedDates_FillsMissingDates()
    {
        var challengeIds = await SeedChallengesAsync(5);

        await SeedScheduleAsync(
            (challengeIds[0], FirstDate));

        await using var dbContext =
            _fixture.CreateDbContext();

        var scheduler = new DailyChallengeScheduler(
            dbContext);

        var result = await scheduler.ScheduleAsync(
            FirstDate.AddDays(3),
            FirstDate.AddDays(2),
            CancellationToken.None);

        Assert.NotNull(result);
        Assert.Equal(4, result.Number);

        var scheduled = await dbContext.DailyChallenges
            .OrderBy(challenge => challenge.Number)
            .ToListAsync();

        Assert.Equal(4, scheduled.Count);

        for (var i = 0; i < scheduled.Count; i++)
        {
            Assert.Equal(i + 1, scheduled[i].Number);

            Assert.Equal(
                FirstDate.AddDays(i),
                scheduled[i].ScheduledDate);
        }

        Assert.Equal(
            4,
            scheduled.Select(challenge =>
                challenge.ChallengeId)
                .Distinct()
                .Count());
    }

    [Fact]
    public async Task ScheduleAsync_ConcurrentRequests_CreatesOnlyOneEntry()
    {
        await SeedChallengesAsync(5);

        var operations = Enumerable.Range(0, 10)
            .Select(_ => new Func<Task<ChallengeMetadataResponse?>>(
                () => ScheduleInNewContextAsync(FirstDate)))
            .ToArray();

        var results = await ConcurrentOperations.RunAsync(
            operations);

        var first = results[0];

        Assert.NotNull(first);

        Assert.All(results, result =>
            Assert.Equal(first, result));

        await using var dbContext =
            _fixture.CreateDbContext();

        var scheduled = Assert.Single(
            await dbContext.DailyChallenges.ToListAsync());

        Assert.Equal(1, scheduled.Number);
        Assert.Equal(FirstDate, scheduled.ScheduledDate);
    }

    [Fact]
    public async Task ScheduleAsync_ConcurrentDates_PreservesChronologicalOrder()
    {
        await SeedChallengesAsync(5);

        var results = await ConcurrentOperations.RunAsync(
            () => ScheduleInNewContextAsync(
                FirstDate.AddDays(2)),
            () => ScheduleInNewContextAsync(
                FirstDate),
            () => ScheduleInNewContextAsync(
                FirstDate.AddDays(1)));

        Assert.All(results, result =>
            Assert.NotNull(result));

        Assert.Equal(3, results[0]!.Number);
        Assert.Equal(1, results[1]!.Number);
        Assert.Equal(2, results[2]!.Number);

        await using var dbContext =
            _fixture.CreateDbContext();

        var scheduled = await dbContext.DailyChallenges
            .OrderBy(challenge => challenge.ScheduledDate)
            .ToListAsync();

        Assert.Equal(3, scheduled.Count);

        for (var i = 0; i < scheduled.Count; i++)
        {
            Assert.Equal(i + 1, scheduled[i].Number);

            Assert.Equal(
                FirstDate.AddDays(i),
                scheduled[i].ScheduledDate);
        }

        Assert.Equal(
            3,
            scheduled.Select(challenge =>
                challenge.ChallengeId)
                .Distinct()
                .Count());
    }

    private async Task<ChallengeMetadataResponse?>
        ScheduleInNewContextAsync(DateOnly date)
    {
        await using var dbContext =
            _fixture.CreateDbContext();

        var scheduler = new DailyChallengeScheduler(
            dbContext);

        return await scheduler.ScheduleAsync(
            date,
            FirstDate,
            CancellationToken.None);
    }

    private async Task<int[]> SeedChallengesAsync(
        int count)
    {
        await using var dbContext =
            _fixture.CreateDbContext();

        var challenges = Enumerable.Range(1, count)
            .Select(index => new Challenge
            {
                Prompt = $"Test Challenge {index}",
                ImportKey = $"test-{Guid.NewGuid():N}"
            })
            .ToArray();

        dbContext.Challenges.AddRange(challenges);

        await dbContext.SaveChangesAsync();

        return challenges
            .Select(challenge => challenge.Id)
            .ToArray();
    }

    private async Task SeedScheduleAsync(
        params (int ChallengeId, DateOnly Date)[] entries)
    {
        await using var dbContext =
            _fixture.CreateDbContext();

        var scheduled = entries
            .Select((entry, index) => new DailyChallenge
            {
                ChallengeId = entry.ChallengeId,
                ScheduledDate = entry.Date,
                Number = index + 1
            });

        dbContext.DailyChallenges.AddRange(scheduled);

        await dbContext.SaveChangesAsync();
    }
}