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
        if (!AuthenticationHeaderValue.TryParse(
                authorization,
                out var credential) ||
            credential is null ||
            !string.Equals(
                credential.Scheme,
                "Bearer",
                StringComparison.OrdinalIgnoreCase) ||
            !Guid.TryParseExact(
                credential.Parameter,
                "D",
                out var sessionId) ||
            sessionId == Guid.Empty)
        {
            return InvalidSessionCredential();
        }

        var result = await _gameSessionService.SubmitAnswerAsync(
            sessionId,
            request.Answer,
            cancellationToken);

        switch (result.Outcome)
        {
            case SubmitAnswerOutcome.Success:
                return Ok(result.Response);

            case SubmitAnswerOutcome.SessionNotFound:
                return InvalidSessionCredential();

            case SubmitAnswerOutcome.SessionExpired:
                return Problem(
                    statusCode: StatusCodes.Status410Gone,
                    title: "Game session expired",
                    detail: "This game session is no longer available.");

            default:
                throw new InvalidOperationException(
                    "Unknown submission outcome.");
        }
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