using NameTendle.Api.Models.Statistics;
using Xunit;

namespace NameTendle.Api.Tests.Models.Statistics;

public class StatisticsRulesTests
{
    [Theory]
    [InlineData(10, 15_000)]
    [InlineData(20, 30_000)]
    public void GetBucketSizeMs_ValidTargetCount_ReturnsExpectedSize(
        short targetCount,
        int expected)
    {
        var actual = StatisticsRules.GetBucketSizeMs(
            targetCount);

        Assert.Equal(expected, actual);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(15)]
    [InlineData(30)]
    public void GetBucketSizeMs_InvalidTargetCount_Throws(
        short targetCount)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            StatisticsRules.GetBucketSizeMs(targetCount));
    }

    [Theory]
    [InlineData(0L, 0)]
    [InlineData(1L, 0)]
    [InlineData(14_999L, 0)]
    [InlineData(15_000L, 1)]
    [InlineData(29_999L, 1)]
    [InlineData(30_000L, 2)]
    [InlineData(164_999L, 10)]
    [InlineData(165_000L, 11)]
    [InlineData(179_999L, 11)]
    [InlineData(180_000L, 12)]
    [InlineData(180_001L, 12)]
    [InlineData(600_000L, 12)]
    [InlineData(long.MaxValue, 12)]
    public void GetBucketIndex_NormalMode_ReturnsExpectedBucket(
        long elapsedTimeMs,
        short expected)
    {
        var actual = StatisticsRules.GetBucketIndex(
            10,
            elapsedTimeMs);

        Assert.Equal(expected, actual);
    }

    [Theory]
    [InlineData(0L, 0)]
    [InlineData(1L, 0)]
    [InlineData(29_999L, 0)]
    [InlineData(30_000L, 1)]
    [InlineData(59_999L, 1)]
    [InlineData(60_000L, 2)]
    [InlineData(329_999L, 10)]
    [InlineData(330_000L, 11)]
    [InlineData(359_999L, 11)]
    [InlineData(360_000L, 12)]
    [InlineData(360_001L, 12)]
    [InlineData(600_000L, 12)]
    [InlineData(long.MaxValue, 12)]
    public void GetBucketIndex_HardMode_ReturnsExpectedBucket(
        long elapsedTimeMs,
        short expected)
    {
        var actual = StatisticsRules.GetBucketIndex(
            20,
            elapsedTimeMs);

        Assert.Equal(expected, actual);
    }

    [Theory]
    [InlineData(10)]
    [InlineData(20)]
    public void GetBucketIndex_NegativeTime_Throws(
        short targetCount)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            StatisticsRules.GetBucketIndex(
                targetCount,
                -1));
    }

    [Fact]
    public void GetBucketIndex_InvalidTargetCount_Throws()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            StatisticsRules.GetBucketIndex(
                15,
                30_000));
    }

    [Fact]
    public void HistogramConfiguration_OverflowIsLastBucket()
    {
        Assert.Equal(
            StatisticsRules.HistogramBucketCount - 1,
            (int)StatisticsRules.OverflowBucketIndex);
    }

    [Theory]
    [InlineData(0L, 100L, 0)]
    [InlineData(1L, 100L, 100)]
    [InlineData(25L, 100L, 2_500)]
    [InlineData(50L, 100L, 5_000)]
    [InlineData(100L, 100L, 10_000)]
    [InlineData(1L, 3L, 3_333)]
    [InlineData(2L, 3L, 6_667)]
    [InlineData(1L, 32L, 312)]
    [InlineData(3L, 32L, 938)]
    public void CalculatePercentage_ValidCounts_ReturnsExpectedPercentage(
        long count,
        long total,
        int expectedHundredths)
    {
        // Arrange
        var expected = expectedHundredths / 100m;

        // Act
        var actual = StatisticsRules.CalculatePercentage(
            count,
            total);

        // Assert
        Assert.Equal<decimal?>(expected, actual);
    }

    [Theory]
    [InlineData(0L)]
    [InlineData(1L)]
    public void CalculatePercentage_ZeroTotal_ReturnsNull(
        long count)
    {
        var actual = StatisticsRules.CalculatePercentage(
            count,
            0);

        Assert.Null(actual);
    }

    [Theory]
    [InlineData(-1L, 10L)]
    [InlineData(1L, -10L)]
    [InlineData(-1L, -1L)]
    public void CalculatePercentage_NegativeCounts_Throws(
        long count,
        long total)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            StatisticsRules.CalculatePercentage(
                count,
                total));
    }
}