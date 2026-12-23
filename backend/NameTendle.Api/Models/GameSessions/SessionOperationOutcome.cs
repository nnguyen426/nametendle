namespace NameTendle.Api.Models.GameSessions;

public enum SessionOperationOutcome
{
    Success = 0,
    SessionNotFound = 1,
    SessionExpired = 2,
    SessionNotFinished = 3,
    SessionNotStarted = 4
}