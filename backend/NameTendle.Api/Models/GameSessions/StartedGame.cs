namespace NameTendle.Api.Models.GameSessions;

public sealed record StartedGame(
    Guid SessionId,
    int ChallengeNumber,
    DateOnly ScheduledDate,
    string Prompt,
    short TargetCount,
    DateTimeOffset StartedAt,
    DateTimeOffset ExpiresAt,
    long ElapsedTimeMs
);