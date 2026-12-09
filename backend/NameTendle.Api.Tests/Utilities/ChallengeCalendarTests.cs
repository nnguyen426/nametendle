using System.Globalization;
using NameTendle.Api.Utilities;
using Xunit;

namespace NameTendle.Api.Tests.Utilities;

public class ChallengeCalendarTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void ResolveTimeZone_MissingValue_ReturnsUtc(
        string? timeZoneId)
    {
        var result = ChallengeCalendar.ResolveTimeZone(
            timeZoneId);

        Assert.Equal(TimeZoneInfo.Utc, result);
    }

    [Theory]
    [InlineData("UTC")]
    [InlineData("America/Winnipeg")]
    [InlineData("Asia/Tokyo")]
    [InlineData("Pacific/Kiritimati")]
    [InlineData("Etc/GMT+12")]
    public void ResolveTimeZone_ValidIdentifier_ReturnsTimeZone(
        string timeZoneId)
    {
        var result = ChallengeCalendar.ResolveTimeZone(
            timeZoneId);

        Assert.NotNull(result);
    }

    [Fact]
    public void ResolveTimeZone_InvalidIdentifier_ReturnsNull()
    {
        var result = ChallengeCalendar.ResolveTimeZone(
            "Invalid/Location");

        Assert.Null(result);
    }

    [Fact]
    public void ResolveTimeZone_ExcessiveLength_ReturnsNull()
    {
        var result = ChallengeCalendar.ResolveTimeZone(
            new string('a', 101));

        Assert.Null(result);
    }

    [Theory]

    // Winnipeg winter midnight.
    [InlineData(
        "2025-12-10T05:59:59Z",
        "America/Winnipeg",
        "2025-12-09")]
    [InlineData(
        "2025-12-10T06:00:00Z",
        "America/Winnipeg",
        "2025-12-10")]

    // Tokyo midnight.
    [InlineData(
        "2025-12-09T14:59:59Z",
        "Asia/Tokyo",
        "2025-12-09")]
    [InlineData(
        "2025-12-09T15:00:00Z",
        "Asia/Tokyo",
        "2025-12-10")]

    // Extreme time offsets.
    [InlineData(
        "2025-12-09T11:00:00Z",
        "Etc/GMT+12",
        "2025-12-08")]
    [InlineData(
        "2025-12-09T11:00:00Z",
        "Pacific/Kiritimati",
        "2025-12-10")]

    // Winnipeg: before spring daylight saving transition.
    [InlineData(
        "2025-03-09T05:59:59Z",
        "America/Winnipeg",
        "2025-03-08")]
    [InlineData(
        "2025-03-09T06:00:00Z",
        "America/Winnipeg",
        "2025-03-09")]

    // Winnipeg: after spring daylight saving transition.
    [InlineData(
        "2025-03-10T04:59:59Z",
        "America/Winnipeg",
        "2025-03-09")]
    [InlineData(
        "2025-03-10T05:00:00Z",
        "America/Winnipeg",
        "2025-03-10")]

    // Winnipeg: before autumn daylight saving transition.
    [InlineData(
        "2025-11-02T04:59:59Z",
        "America/Winnipeg",
        "2025-11-01")]
    [InlineData(
        "2025-11-02T05:00:00Z",
        "America/Winnipeg",
        "2025-11-02")]

    // Winnipeg: after autumn daylight saving transition.
    [InlineData(
        "2025-11-03T05:59:59Z",
        "America/Winnipeg",
        "2025-11-02")]
    [InlineData(
        "2025-11-03T06:00:00Z",
        "America/Winnipeg",
        "2025-11-03")]
    public void GetDate_ReturnsExpectedLocalDate(
        string timestamp,
        string timeZoneId,
        string expectedDate)
    {
        var instant = DateTimeOffset.Parse(
            timestamp,
            CultureInfo.InvariantCulture);

        var timeZone = ChallengeCalendar.ResolveTimeZone(
            timeZoneId);

        Assert.NotNull(timeZone);

        var expected = DateOnly.ParseExact(
            expectedDate,
            "yyyy-MM-dd",
            CultureInfo.InvariantCulture);

        var actual = ChallengeCalendar.GetDate(
            instant,
            timeZone);

        Assert.Equal(expected, actual);
    }

    [Theory]
    [InlineData(
        "2025-12-09T00:00:00Z",
        "2025-12-08")]
    [InlineData(
        "2025-12-09T11:59:59Z",
        "2025-12-08")]
    [InlineData(
        "2025-12-09T12:00:00Z",
        "2025-12-09")]
    [InlineData(
        "2025-12-09T23:59:59Z",
        "2025-12-09")]
    public void GetEarliestCurrentDate_ReturnsExpectedDate(
        string timestamp,
        string expectedDate)
    {
        var instant = DateTimeOffset.Parse(
            timestamp,
            CultureInfo.InvariantCulture);

        var expected = DateOnly.ParseExact(
            expectedDate,
            "yyyy-MM-dd",
            CultureInfo.InvariantCulture);

        var actual =
            ChallengeCalendar.GetEarliestCurrentDate(
                instant);

        Assert.Equal(expected, actual);
    }
}