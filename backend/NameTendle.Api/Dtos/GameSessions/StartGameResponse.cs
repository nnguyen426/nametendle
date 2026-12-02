namespace NameTendle.Api.Dtos.GameSessions;

public sealed record StartGameResponse(
    Guid SessionId,
    int ChallengeNumber,
    string Prompt,
    short TargetCount,
    DateTimeOffset StartedAt,
    DateTimeOffset ExpiresAt
);