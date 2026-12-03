using System.Net.Http.Headers;
using Microsoft.AspNetCore.Mvc;
using NameTendle.Api.Dtos.GameSessions;
using NameTendle.Api.Models.GameSessions;
using NameTendle.Api.Services;

namespace NameTendle.Api.Controllers;

[ApiController]
[Route("api/sessions")]
[ResponseCache(
    Location = ResponseCacheLocation.None,
    NoStore = true)]
public class SessionsController : ControllerBase
{
    private readonly GameSessionService _gameSessionService;

    public SessionsController(
        GameSessionService gameSessionService)
    {
        _gameSessionService = gameSessionService;
    }

    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<StartGameResponse>> StartGame(
        [FromBody] StartGameRequest request,
        CancellationToken cancellationToken)
    {
        var session = await _gameSessionService.StartGameAsync(
            request.ChallengeNumber,
            request.TargetCount,
            cancellationToken);

        if (session is null)
        {
            return Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "Daily challenge unavailable",
                detail: "Refresh today's challenge and try again.");
        }

        return StatusCode(
            StatusCodes.Status201Created,
            session);
    }

    [HttpPost("answers")]
    [RequestSizeLimit(4096)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status410Gone)]
    public async Task<ActionResult<SubmitAnswerResponse>> SubmitAnswer(
        [FromHeader(Name = "Authorization")] string? authorization,
        [FromBody] SubmitAnswerRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetSessionId(authorization, out var sessionId))
        {
            return InvalidSessionCredential();
        }

        var result = await _gameSessionService.SubmitAnswerAsync(
            sessionId,
            request.Answer,
            cancellationToken);

        return MapSessionResult(result);
    }

    [HttpGet("current")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status410Gone)]
    public async Task<ActionResult<GameSessionResponse>> GetCurrentSession(
        [FromHeader(Name = "Authorization")] string? authorization,
        CancellationToken cancellationToken)
    {
        if (!TryGetSessionId(authorization, out var sessionId))
        {
            return InvalidSessionCredential();
        }

        var result = await _gameSessionService.GetSessionAsync(
            sessionId,
            cancellationToken);

        return MapSessionResult(result);
    }

    [HttpPost("give-up")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status410Gone)]
    public async Task<ActionResult<GameSessionResponse>> GiveUp(
        [FromHeader(Name = "Authorization")] string? authorization,
        CancellationToken cancellationToken)
    {
        if (!TryGetSessionId(authorization, out var sessionId))
        {
            return InvalidSessionCredential();
        }

        var result = await _gameSessionService.GiveUpAsync(
            sessionId,
            cancellationToken);

        return MapSessionResult(result);
    }

    private ActionResult<T> MapSessionResult<T>(
        SessionOperationResult<T> result)
        where T : class
    {
        switch (result.Outcome)
        {
            case SessionOperationOutcome.Success:
                return Ok(result.Response);

            case SessionOperationOutcome.SessionNotFound:
                return InvalidSessionCredential();

            case SessionOperationOutcome.SessionExpired:
                return Problem(
                    statusCode: StatusCodes.Status410Gone,
                    title: "Game session expired",
                    detail: "This game session is no longer available.");

            default:
                throw new InvalidOperationException(
                    "Unknown session operation outcome.");
        }
    }

    private static bool TryGetSessionId(
        string? authorization,
        out Guid sessionId)
    {
        sessionId = Guid.Empty;

        return AuthenticationHeaderValue.TryParse(
                authorization,
                out var credential) &&
            credential is not null &&
            string.Equals(
                credential.Scheme,
                "Bearer",
                StringComparison.OrdinalIgnoreCase) &&
            Guid.TryParseExact(
                credential.Parameter,
                "D",
                out sessionId) &&
            sessionId != Guid.Empty;
    }

    private ObjectResult InvalidSessionCredential()
    {
        Response.Headers["WWW-Authenticate"] = "Bearer";

        return Problem(
            statusCode: StatusCodes.Status401Unauthorized,
            title: "Invalid session credential",
            detail: "A valid game session credential is required.");
    }
}