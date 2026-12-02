using NameTendle.Api.Dtos.GameSessions;

namespace NameTendle.Api.Models.GameSessions;

public sealed record SubmitAnswerResult(
    SubmitAnswerOutcome Outcome,
    SubmitAnswerResponse? Response = null
);