namespace NameTendle.Api.Models.Statistics;

public static class StatisticsRules
{
    public const short NormalTargetCount = 10;
    public const short HardTargetCount = 20;

    public const int NormalBucketSizeMs = 15_000;
    public const int HardBucketSizeMs = 30_000;

    public const int HistogramBucketCount = 13;
    public const short OverflowBucketIndex = 12;

    public const long MaximumEligibleAnswerIntervalMs = 600_000;

    public static int GetBucketSizeMs(short targetCount)
    {
        return targetCount switch
        {
            NormalTargetCount => NormalBucketSizeMs,
            HardTargetCount => HardBucketSizeMs,

            _ => throw new ArgumentOutOfRangeException(
                nameof(targetCount))
        };
    }

    public static short GetBucketIndex(
        short targetCount,
        long elapsedTimeMs)
    {
        ArgumentOutOfRangeException.ThrowIfNegative(
            elapsedTimeMs);

        var bucketSizeMs = GetBucketSizeMs(targetCount);

        return (short)Math.Min(
            elapsedTimeMs / bucketSizeMs,
            OverflowBucketIndex);
    }

    public static decimal? CalculatePercentage(
        long count,
        long total)
    {
        ArgumentOutOfRangeException.ThrowIfNegative(count);
        ArgumentOutOfRangeException.ThrowIfNegative(total);

        if (total == 0)
        {
            return null;
        }

        return Math.Round(
            (decimal)count / total * 100m,
            2);
    }
}