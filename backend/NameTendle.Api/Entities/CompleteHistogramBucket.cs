namespace NameTendle.Api.Entities;

public class CompletionHistogramBucket
{
    public int DailyChallengeId { get; set; }

    public short TargetCount { get; set; }

    public short BucketIndex { get; set; }

    public long CompletionCount { get; set; }

    public DailyChallenge DailyChallenge { get; set; } = null!;
}