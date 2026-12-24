namespace NameTendle.Api.Dtos.GameSessions;

public sealed record AcceptedAnswerResponse(
    int Id,
    string Name,
    short Position,
    long? AcceptedElapsedTimeMs = null
);