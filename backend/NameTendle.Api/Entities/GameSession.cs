using NameTendle.Api.Models.GameSessions;

namespace NameTendle.Api.Entities;

public class GameSession
{
    public Guid Id { get; set; }

    public int DailyChallengeId { get; set; }

    public int ChallengeId { get; set; }

    public short TargetCount { get; set; }

    public GameSessionStatus Status { get; set; }

    public DateTimeOffset StartedAt { get; set; }

    public DateTimeOffset? FinishedAt { get; set; }

    public DateTimeOffset ExpiresAt { get; set; }

    public long? NormalCompletionMs { get; set; }

    public long? HardCompletionMs { get; set; }

    public DailyChallenge DailyChallenge { get; set; } = null!;

    public ICollection<SessionAnswer> AcceptedAnswers { get; } =
        new List<SessionAnswer>();
}