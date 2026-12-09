using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Data;
using NameTendle.Api.Dtos;

namespace NameTendle.Api.Services;

public class ChallengeService
{
    private readonly NameTendleDbContext _dbContext;
    private readonly TimeProvider _timeProvider;
    private readonly DailyChallengeScheduler _scheduler;

    public ChallengeService(
        NameTendleDbContext dbContext,
        TimeProvider timeProvider,
        DailyChallengeScheduler scheduler)
    {
        _dbContext = dbContext;
        _timeProvider = timeProvider;
        _scheduler = scheduler;
    }

    public async Task<ChallengeMetadataResponse?> GetTodayChallengeAsync(
        CancellationToken cancellationToken)
    {
        var today = DateOnly.FromDateTime(
            _timeProvider.GetUtcNow().UtcDateTime);

        var existing = await _dbContext.DailyChallenges
            .Where(dailyChallenge =>
                dailyChallenge.ScheduledDate == today)
            .Select(dailyChallenge => new ChallengeMetadataResponse(
                dailyChallenge.Number,
                dailyChallenge.ScheduledDate))
            .SingleOrDefaultAsync(cancellationToken);

        if (existing is not null)
        {
            return existing;
        }

        return await _scheduler.ScheduleAsync(
            today,
            cancellationToken);
    }
}