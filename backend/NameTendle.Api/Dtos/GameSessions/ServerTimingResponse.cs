namespace NameTendle.Api.Dtos.GameSessions;

public sealed record ServerTimingResponse(
    DateTimeOffset RequestReceivedAt,
    DateTimeOffset ResponseCreatedAt
);