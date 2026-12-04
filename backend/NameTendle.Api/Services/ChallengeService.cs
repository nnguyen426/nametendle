using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Data;
using NameTendle.Api.Dtos;

namespace NameTendle.Api.Services;

public class ChallengeService
{
    private readonly NameTendleDbContext _dbContext;
    private readonly TimeProvider _timeProvider;

    public ChallengeService(
        NameTendleDbContext dbContext,
        TimeProvider timeProvider)
    {
        _dbContext = dbContext;
        _timeProvider = timeProvider;
    }

    public async Task<ChallengeMetadataResponse?> GetTodayChallengeAsync(
        CancellationToken cancellationToken)
    {
        var today = DateOnly.FromDateTime(
            _timeProvider.GetUtcNow().UtcDateTime);

        return await _dbContext.DailyChallenges
            .Where(dailyChallenge =>
                dailyChallenge.ScheduledDate == today)
            .Select(dailyChallenge => new ChallengeMetadataResponse(
                dailyChallenge.Number,
                dailyChallenge.ScheduledDate))
            .SingleOrDefaultAsync(cancellationToken);
    }
}