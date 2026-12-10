namespace NameTendle.Api.Entities;

public class AnswerStatistic
{
    public int DailyChallengeId { get; set; }

    public int ChallengeId { get; set; }

    public int AnswerId { get; set; }

    public long NormalCount { get; set; }

    public long HardCount { get; set; }

    public long OverallCount => NormalCount + HardCount;

    public DailyChallenge DailyChallenge { get; set; } = null!;

    public Answer Answer { get; set; } = null!;
}