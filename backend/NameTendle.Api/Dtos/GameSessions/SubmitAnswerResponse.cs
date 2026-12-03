namespace NameTendle.Api.Dtos.GameSessions;

public sealed record SubmitAnswerResponse(
    string Status,
    string SessionStatus,
    short TargetCount,
    IReadOnlyList<AcceptedAnswerResponse> AcceptedAnswers,
    long ElapsedTimeMs,
    long? NormalCompletionTimeMs,
    long? HardCompletionTimeMs,
    DateTimeOffset? FinishedAt
)
{
    public int CorrectCount => AcceptedAnswers.Count;
}