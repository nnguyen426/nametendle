namespace NameTendle.Api.Dtos.Statistics;

public sealed record AnswerPopularityResponse(
    int Id,
    string Name,
    short Position,
    long NormalCount,
    long HardCount,
    long OverallCount,
    decimal? NormalPopularityPercent,
    decimal? HardPopularityPercent,
    decimal? OverallPopularityPercent
);