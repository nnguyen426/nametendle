namespace NameTendle.Api.Entities;

public class DailyChallenge
{
    public int Id { get; set; }

    public int ChallengeId { get; set; }

    public int Number { get; set; }

    public DateOnly ScheduledDate { get; set; }

    public Challenge Challenge { get; set; } = null!;
}