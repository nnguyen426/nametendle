using NameTendle.Api.Models.Statistics;

namespace NameTendle.Api.Dtos.Statistics;

public sealed record CompletionHistogramResponse(
    short TargetCount,
    int BucketSizeMs,
    IReadOnlyList<long> Counts,
    long UnfinishedCount
)
{
    public long CompletedCount => Counts.Sum();

    public long FinalizedAttemptCount =>
        CompletedCount + UnfinishedCount;

    public decimal? CompletionRatePercent =>
        StatisticsRules.CalculatePercentage(
            CompletedCount,
            FinalizedAttemptCount);
}