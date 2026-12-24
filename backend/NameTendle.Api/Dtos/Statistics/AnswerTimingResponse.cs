namespace NameTendle.Api.Dtos.Statistics;

public sealed record AnswerTimingResponse(
    short Position,
    string? PersonalAnswer,
    long? PersonalIntervalMs,
    decimal? AverageIntervalMs,
    long OtherPlayerCount
);