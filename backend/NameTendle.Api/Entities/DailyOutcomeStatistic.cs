namespace NameTendle.Api.Entities;

public class DailyOutcomeStatistic
{
    public int DailyChallengeId { get; set; }

    public short TargetCount { get; set; }

    public long UnfinishedCount { get; set; }

    public long FinalizedSessionCount { get; set; }

    public DailyChallenge DailyChallenge { get; set; } = null!;
}