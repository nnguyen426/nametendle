namespace NameTendle.Api.Entities;

public class SessionAnswer
{
    public Guid SessionId { get; set; }

    public int ChallengeId { get; set; }

    public int AnswerId { get; set; }

    public short Position { get; set; }

    public long? AcceptedElapsedTimeMs { get; set; }

    public GameSession GameSession { get; set; } = null!;

    public Answer Answer { get; set; } = null!;
}