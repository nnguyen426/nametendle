namespace NameTendle.Api.Models.GameSessions;

public sealed record SessionOperationResult<T>(
    SessionOperationOutcome Outcome,
    T? Response = null
) where T : class;