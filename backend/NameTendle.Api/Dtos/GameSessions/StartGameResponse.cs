namespace NameTendle.Api.Dtos.GameSessions;

public sealed record StartGameResponse(
    string SessionKey,
    int ChallengeNumber,
    DateOnly ScheduledDate,
    string Prompt,
    short TargetCount,
    DateTimeOffset StartedAt,
    DateTimeOffset ExpiresAt,
    long ElapsedTimeMs
)
{
    public ServerTimingResponse? Timing { get; init; }
}