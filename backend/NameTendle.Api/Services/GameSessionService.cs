using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Data;
using NameTendle.Api.Dtos.GameSessions;
using NameTendle.Api.Entities;
using NameTendle.Api.Models.GameSessions;

namespace NameTendle.Api.Services;

public class GameSessionService
{
    private static readonly TimeSpan SessionLifetime =
        TimeSpan.FromHours(24);

    private readonly NameTendleDbContext _dbContext;
    private readonly TimeProvider _timeProvider;

    public GameSessionService(
        NameTendleDbContext dbContext,
        TimeProvider timeProvider)
    {
        _dbContext = dbContext;
        _timeProvider = timeProvider;
    }

    public async Task<StartGameResponse?> StartGameAsync(
        int challengeNumber,
        int targetCount,
        CancellationToken cancellationToken)
    {
        if (targetCount is not (10 or 20))
        {
            throw new ArgumentOutOfRangeException(
                nameof(targetCount));
        }

        var today = DateOnly.FromDateTime(
            _timeProvider.GetUtcNow().UtcDateTime);

        var dailyChallenge = await _dbContext.DailyChallenges
            .Where(challenge =>
                challenge.ScheduledDate == today &&
                challenge.Number == challengeNumber)
            .Select(challenge => new
            {
                challenge.Id,
                challenge.ChallengeId,
                challenge.Number,
                challenge.Challenge.Prompt
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (dailyChallenge is null)
        {
            return null;
        }

        var startedAt = _timeProvider.GetUtcNow();

        // The daily challenge may have changed during the query.
        if (DateOnly.FromDateTime(startedAt.UtcDateTime) != today)
        {
            return null;
        }

        var session = new GameSession
        {
            Id = Guid.NewGuid(),
            DailyChallengeId = dailyChallenge.Id,
            ChallengeId = dailyChallenge.ChallengeId,
            TargetCount = (short)targetCount,
            Status = GameSessionStatus.Active,
            StartedAt = startedAt,
            ExpiresAt = startedAt.Add(SessionLifetime)
        };

        _dbContext.GameSessions.Add(session);

        await _dbContext.SaveChangesAsync(cancellationToken);

        return new StartGameResponse(
            SessionId: session.Id,
            ChallengeNumber: dailyChallenge.Number,
            Prompt: dailyChallenge.Prompt,
            TargetCount: session.TargetCount,
            StartedAt: session.StartedAt,
            ExpiresAt: session.ExpiresAt);
    }
}