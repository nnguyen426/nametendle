namespace NameTendle.Api.Dtos.GameSessions;

public sealed record StartGameResponse(
    string SessionKey,
    int ChallengeNumber,
    string Prompt,
    short TargetCount,
    DateTimeOffset StartedAt,
    DateTimeOffset ExpiresAt
);