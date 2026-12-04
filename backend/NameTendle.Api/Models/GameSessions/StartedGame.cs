namespace NameTendle.Api.Models.GameSessions;

public sealed record StartedGame(
    Guid SessionId,
    int ChallengeNumber,
    string Prompt,
    short TargetCount,
    DateTimeOffset StartedAt,
    DateTimeOffset ExpiresAt
);