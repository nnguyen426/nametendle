using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using NameTendle.Api.Dtos;
using NameTendle.Api.Entities;
using NameTendle.Api.Models.GameSessions;
using NameTendle.Api.Services;
using NameTendle.IntegrationTests.Fixtures;
using Xunit;

namespace NameTendle.IntegrationTests.Services;

public class ChallengeServiceTests :
    IClassFixture<PostgreSqlFixture>,
    IAsyncLifetime
{
    private readonly PostgreSqlFixture _fixture;

    private readonly ManualTimeProvider _clock =
        new(new DateTimeOffset(
            2026, 12, 9, 11, 0, 0,
            TimeSpan.Zero));

    public ChallengeServiceTests(
        PostgreSqlFixture fixture)
    {
        _fixture = fixture;
    }

    public async Task InitializeAsync()
    {
        await _fixture.ResetAsync();

        await using var dbContext =
            _fixture.CreateDbContext();

        var challenges = Enumerable.Range(1, 3)
            .Select(index => new Challenge
            {
                Prompt = $"Test Challenge {index}",
                ImportKey = $"test-challenge-{index}"
            });

        dbContext.Challenges.AddRange(challenges);

        await dbContext.SaveChangesAsync();
    }

    public Task DisposeAsync()
    {
        return Task.CompletedTask;
    }

    [Fact]
    public async Task GetTodayChallengeAsync_DifferentTimeZones_ReturnsCorrectDates()
    {
        // Request the latest local date first.
        var kiritimati = await GetTodayAsync(
            "Pacific/Kiritimati");

        var winnipeg = await GetTodayAsync(
            "America/Winnipeg");

        var tokyo = await GetTodayAsync(
            "Asia/Tokyo");

        var earliest = await GetTodayAsync(
            "Etc/GMT+12");

        Assert.NotNull(kiritimati);
        Assert.NotNull(winnipeg);
        Assert.NotNull(tokyo);
        Assert.NotNull(earliest);

        Assert.Equal(
            new DateOnly(2026, 12, 10),
            kiritimati.ScheduledDate);

        Assert.Equal(
            new DateOnly(2026, 12, 9),
            winnipeg.ScheduledDate);

        Assert.Equal(
            new DateOnly(2026, 12, 8),
            earliest.ScheduledDate);

        // Winnipeg and Tokyo are on the same date.
        Assert.Equal(winnipeg, tokyo);

        Assert.Equal(1, earliest.Number);
        Assert.Equal(2, winnipeg.Number);
        Assert.Equal(3, kiritimati.Number);

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Equal(
            3,
            await dbContext.DailyChallenges.CountAsync());
    }

    [Fact]
    public async Task GetTodayChallengeAsync_UtcMidnight_PreservesLocalChallenge()
    {
        _clock.SetUtcNow(new DateTimeOffset(
            2026, 12, 9, 23, 59, 59,
            TimeSpan.Zero));

        var before = await GetTodayAsync(
            "America/Winnipeg");

        _clock.Advance(TimeSpan.FromSeconds(1));

        var after = await GetTodayAsync(
            "America/Winnipeg");

        Assert.NotNull(before);
        Assert.Equal(before, after);

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Equal(
            1,
            await dbContext.DailyChallenges.CountAsync());
    }

    [Fact]
    public async Task GetTodayChallengeAsync_LocalMidnight_ReturnsNextChallenge()
    {
        _clock.SetUtcNow(new DateTimeOffset(
            2026, 12, 10, 5, 59, 59,
            TimeSpan.Zero));

        var before = await GetTodayAsync(
            "America/Winnipeg");

        _clock.Advance(TimeSpan.FromSeconds(1));

        var after = await GetTodayAsync(
            "America/Winnipeg");

        Assert.NotNull(before);
        Assert.NotNull(after);

        Assert.Equal(
            new DateOnly(2026, 12, 9),
            before.ScheduledDate);

        Assert.Equal(
            new DateOnly(2026, 12, 10),
            after.ScheduledDate);

        Assert.Equal(
            before.Number + 1,
            after.Number);

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Equal(
            2,
            await dbContext.DailyChallenges.CountAsync());
    }

    [Fact]
    public async Task StartGameAsync_LocalMidnight_PreservesExistingSession()
    {
        _clock.SetUtcNow(new DateTimeOffset(
            2026, 12, 10, 5, 59, 59,
            TimeSpan.Zero));

        var today = await GetTodayAsync(
            "America/Winnipeg");

        Assert.NotNull(today);

        var timeZone = TimeZoneInfo.FindSystemTimeZoneById(
            "America/Winnipeg");

        await using var dbContext =
            _fixture.CreateDbContext();

        using var memoryCache =
            new MemoryCache(new MemoryCacheOptions());

        var gameSessionService = new GameSessionService(
            dbContext,
            _clock,
            new AnswerCatalogService(
                dbContext,
                memoryCache),
            new AnswerValidationService(),
            new StatisticsAggregationService(
                dbContext));

        var started = await gameSessionService.StartGameAsync(
            today.Number,
            10,
            timeZone,
            CancellationToken.None);

        Assert.NotNull(started);

        // The UTC date differs from the scheduled date.
        Assert.Equal(
            new DateOnly(2026, 12, 9),
            started.ScheduledDate);

        Assert.Equal(
            new DateOnly(2026, 12, 10),
            DateOnly.FromDateTime(
                started.StartedAt.UtcDateTime));

        _clock.Advance(TimeSpan.FromSeconds(1));

        // A new session cannot start yesterday's challenge.
        var staleStart =
            await gameSessionService.StartGameAsync(
                today.Number,
                10,
                timeZone,
                CancellationToken.None);

        Assert.Null(staleStart);

        // But the existing session remains recoverable.
        var recovered =
            await gameSessionService.GetSessionAsync(
                started.SessionId,
                CancellationToken.None);

        Assert.Equal(
            SessionOperationOutcome.Success,
            recovered.Outcome);

        Assert.NotNull(recovered.Response);

        Assert.Equal(
            "active",
            recovered.Response.SessionStatus);

        Assert.Equal(
            started.ScheduledDate,
            recovered.Response.ScheduledDate);

        Assert.Equal(
            today.Number,
            recovered.Response.ChallengeNumber);
    }

    private async Task<ChallengeMetadataResponse?>
        GetTodayAsync(string timeZoneId)
    {
        await using var dbContext =
            _fixture.CreateDbContext();

        var scheduler = new DailyChallengeScheduler(
            dbContext);

        var service = new ChallengeService(
            dbContext,
            _clock,
            scheduler);

        var timeZone =
            TimeZoneInfo.FindSystemTimeZoneById(
                timeZoneId);

        return await service.GetTodayChallengeAsync(
            timeZone,
            CancellationToken.None);
    }
}