namespace NameTendle.Api.Dtos.Statistics;

public sealed record RankedAnswerResponse(
    int Id,
    string Name,
    long OverallCount,
    decimal? OverallPopularityPercent
);