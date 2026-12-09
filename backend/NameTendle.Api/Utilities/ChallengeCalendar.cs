namespace NameTendle.Api.Utilities;

public static class ChallengeCalendar
{
    public static TimeZoneInfo? ResolveTimeZone(
        string? timeZoneId)
    {
        if (string.IsNullOrWhiteSpace(timeZoneId))
        {
            return TimeZoneInfo.Utc;
        }

        if (timeZoneId.Length > 100)
        {
            return null;
        }

        return TimeZoneInfo.TryFindSystemTimeZoneById(
            timeZoneId,
            out var timeZone)
                ? timeZone
                : null;
    }

    public static DateOnly GetDate(
        DateTimeOffset instant,
        TimeZoneInfo timeZone)
    {
        var localTime = TimeZoneInfo.ConvertTime(
            instant,
            timeZone);

        return DateOnly.FromDateTime(
            localTime.DateTime);
    }

    public static DateOnly GetEarliestCurrentDate(
        DateTimeOffset instant)
    {
        // UTC-12 represents the westernmost time offset.
        var earliestLocalTime = instant.ToOffset(
            TimeSpan.FromHours(-12));

        return DateOnly.FromDateTime(
            earliestLocalTime.DateTime);
    }
}