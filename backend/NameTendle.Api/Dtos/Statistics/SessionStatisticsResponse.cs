namespace NameTendle.Api.Dtos.Statistics;

public sealed record SessionStatisticsResponse(
    int ChallengeNumber,
    CompletionHistogramResponse Normal,
    CompletionHistogramResponse Hard,
    IReadOnlyList<AnswerPopularityResponse> AnswerPopularity,
    IReadOnlyList<RankedAnswerResponse> MostCommonAnswers,
    IReadOnlyList<RankedAnswerResponse> RarestAnswers,
    IReadOnlyList<AnswerTimingResponse> AnswerTimings
);