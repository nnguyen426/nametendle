namespace NameTendle.Api.Entities;

public class AnswerTimingStatistic
{
    public int DailyChallengeId { get; set; }

    public short Position { get; set; }

    public long TotalIntervalMs { get; set; }

    public long SampleCount { get; set; }

    public DailyChallenge DailyChallenge { get; set; } = null!;
}