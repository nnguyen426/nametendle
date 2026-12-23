namespace NameTendle.Api.Dtos.GameSessions;

public sealed record GameSessionResponse(
    string SessionKey,
    int ChallengeNumber,
    DateOnly ScheduledDate,
    string Prompt,
    string SessionStatus,
    short TargetCount,
    DateTimeOffset StartedAt,
    DateTimeOffset ExpiresAt,
    IReadOnlyList<AcceptedAnswerResponse> AcceptedAnswers,
    long ElapsedTimeMs,
    long? NormalCompletionTimeMs,
    long? HardCompletionTimeMs,
    DateTimeOffset? FinishedAt
)
{
    public ServerTimingResponse? Timing { get; init; }

    public int CorrectCount => AcceptedAnswers.Count;
}