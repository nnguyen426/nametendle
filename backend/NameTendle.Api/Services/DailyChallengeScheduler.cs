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
        CancellationToken cancellationToken)
    {
        await using var transaction =
            await _dbContext.Database.BeginTransactionAsync(
                IsolationLevel.ReadCommitted,
                cancellationToken);

        // Prevent concurrent scheduling operations.
        await _dbContext.Database.ExecuteSqlRawAsync(
            "LOCK TABLE daily_challenges IN SHARE ROW EXCLUSIVE MODE",
            cancellationToken);

        // Another request may have scheduled this date
        // while we were waiting for the lock.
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

        // Do not insert dates before an existing future schedule.
        var hasFutureSchedule = await _dbContext.DailyChallenges
            .AnyAsync(
                challenge => challenge.ScheduledDate > date,
                cancellationToken);

        if (hasFutureSchedule)
        {
            return null;
        }

        var challengeId = await SelectChallengeIdAsync(
            cancellationToken);

        if (challengeId is null)
        {
            return null;
        }

        var latestNumber = await _dbContext.DailyChallenges
            .MaxAsync(
                challenge => (int?)challenge.Number,
                cancellationToken) ?? 0;

        var dailyChallenge = new DailyChallenge
        {
            ChallengeId = challengeId.Value,
            Number = latestNumber + 1,
            ScheduledDate = date
        };

        _dbContext.DailyChallenges.Add(dailyChallenge);

        await _dbContext.SaveChangesAsync(cancellationToken);

        await transaction.CommitAsync(cancellationToken);

        return new ChallengeMetadataResponse(
            dailyChallenge.Number,
            dailyChallenge.ScheduledDate);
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