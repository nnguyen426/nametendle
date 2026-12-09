using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Data;
using NameTendle.Api.Dtos;
using NameTendle.Api.Utilities;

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
        TimeZoneInfo timeZone,
        CancellationToken cancellationToken)
    {
        var now = _timeProvider.GetUtcNow();

        var today = ChallengeCalendar.GetDate(
            now,
            timeZone);

        var existing = await _dbContext.DailyChallenges
            .Where(dailyChallenge =>
                dailyChallenge.ScheduledDate == today)
            .Select(dailyChallenge =>
                new ChallengeMetadataResponse(
                    dailyChallenge.Number,
                    dailyChallenge.ScheduledDate))
            .SingleOrDefaultAsync(cancellationToken);

        if (existing is not null)
        {
            return existing;
        }

        return await _scheduler.ScheduleAsync(
            today,
            ChallengeCalendar.GetEarliestCurrentDate(now),
            cancellationToken);
    }
}