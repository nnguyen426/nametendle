using System.Data;
using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Data;
using NameTendle.Api.Dtos;
using NameTendle.Api.Entities;

namespace NameTendle.Api.Services;

public class DailyChallengeScheduler
{
    private readonly NameTendleDbContext _dbContext;

    public DailyChallengeScheduler(
        NameTendleDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<ChallengeMetadataResponse?> ScheduleAsync(
        DateOnly date,
        DateOnly earliestCurrentDate,
        CancellationToken cancellationToken)
    {
        await using var transaction =
            await _dbContext.Database.BeginTransactionAsync(
                IsolationLevel.ReadCommitted,
                cancellationToken);

        await _dbContext.Database.ExecuteSqlRawAsync(
            "LOCK TABLE daily_challenges IN SHARE ROW EXCLUSIVE MODE",
            cancellationToken);

        // Recheck after acquiring the database lock.
        var existing = await _dbContext.DailyChallenges
            .Where(challenge =>
                challenge.ScheduledDate == date)
            .Select(challenge => new ChallengeMetadataResponse(
                challenge.Number,
                challenge.ScheduledDate))
            .SingleOrDefaultAsync(cancellationToken);

        if (existing is not null)
        {
            await transaction.CommitAsync(cancellationToken);

            return existing;
        }

        var latest = await _dbContext.DailyChallenges
            .AsNoTracking()
            .OrderByDescending(challenge =>
                challenge.ScheduledDate)
            .FirstOrDefaultAsync(cancellationToken);

        var nextDate = latest is null
            ? earliestCurrentDate
            : latest.ScheduledDate.AddDays(1);

        var nextNumber = latest is null
            ? 1
            : latest.Number + 1;

        // Existing historical schedule entries remain immutable.
        if (nextDate > date)
        {
            return null;
        }

        DailyChallenge? scheduledChallenge = null;

        // Fill missing dates in chronological order.
        while (nextDate <= date)
        {
            var challengeId = await SelectChallengeIdAsync(
                cancellationToken);

            if (challengeId is null)
            {
                return null;
            }

            scheduledChallenge = new DailyChallenge
            {
                ChallengeId = challengeId.Value,
                Number = nextNumber,
                ScheduledDate = nextDate
            };

            _dbContext.DailyChallenges.Add(
                scheduledChallenge);

            await _dbContext.SaveChangesAsync(
                cancellationToken);

            nextDate = nextDate.AddDays(1);
            nextNumber++;
        }

        if (scheduledChallenge is null)
        {
            return null;
        }

        await transaction.CommitAsync(
            cancellationToken);

        return new ChallengeMetadataResponse(
            scheduledChallenge.Number,
            scheduledChallenge.ScheduledDate);
    }

    private async Task<int?> SelectChallengeIdAsync(
        CancellationToken cancellationToken)
    {
        var unusedChallengeIds = await _dbContext.Challenges
            .Where(challenge => !challenge.DailyChallenges.Any())
            .Select(challenge => challenge.Id)
            .ToListAsync(cancellationToken);

        // Prioritize challenges that have never been scheduled.
        if (unusedChallengeIds.Count > 0)
        {
            var randomIndex = Random.Shared.Next(
                unusedChallengeIds.Count);

            return unusedChallengeIds[randomIndex];
        }

        // Otherwise, reuse the least recently scheduled challenge.
        return await _dbContext.DailyChallenges
            .GroupBy(dailyChallenge => dailyChallenge.ChallengeId)
            .OrderBy(group => group.Max(
                dailyChallenge => dailyChallenge.ScheduledDate))
            .ThenBy(group => group.Key)
            .Select(group => (int?)group.Key)
            .FirstOrDefaultAsync(cancellationToken);
    }
}