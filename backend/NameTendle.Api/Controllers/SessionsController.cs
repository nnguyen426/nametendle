using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using NameTendle.Api.Dtos.GameSessions;
using NameTendle.Api.Dtos.Statistics;
using NameTendle.Api.Models.GameSessions;
using NameTendle.Api.Security;
using NameTendle.Api.Services;
using NameTendle.Api.Utilities;

namespace NameTendle.Api.Controllers;

[ApiController]
[Route("api/sessions")]
[ResponseCache(
    Location = ResponseCacheLocation.None,
    NoStore = true)]
public class SessionsController : ControllerBase
{
    private readonly GameSessionService _gameSessionService;

    private readonly StatisticsQueryService
        _statisticsQueryService;

    private readonly TimeProvider _timeProvider;

    public SessionsController(
        GameSessionService gameSessionService,
        StatisticsQueryService statisticsQueryService,
        TimeProvider timeProvider)
    {
        _gameSessionService = gameSessionService;
        _statisticsQueryService = statisticsQueryService;
        _timeProvider = timeProvider;
    }
    
    [HttpPost]
    [EnableRateLimiting(RateLimitPolicies.StartGame)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<StartGameResponse>> StartGame(
        [FromBody] StartGameRequest request,
        [FromQuery] string? timeZone,
        CancellationToken cancellationToken)
    {
        var requestReceivedAt = _timeProvider.GetUtcNow();

        var resolvedTimeZone =
            ChallengeCalendar.ResolveTimeZone(timeZone);

        if (resolvedTimeZone is null)
        {
            return BadRequest("Invalid time zone.");
        }

        if (
            TryReadSessionCookie(out var existingSessionId) &&
            await _gameSessionService.SessionMatchesChallengeAsync(
                existingSessionId,
                request.ChallengeNumber,
                cancellationToken))
        {
            return Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "Challenge already attempted",
                detail:
                    "An existing game session belongs to this challenge.");
        }

        var session = await _gameSessionService.StartGameAsync(
            request.ChallengeNumber,
            request.TargetCount,
            resolvedTimeZone,
            cancellationToken);

        if (session is null)
        {
            return Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "Daily challenge unavailable",
                detail: "Refresh today's challenge and try again.");
        }

        Response.Cookies.Append(
            GameSessionCredential.CookieName,
            session.SessionId.ToString("D"),
            new CookieOptions
            {
                HttpOnly = true,
                Secure = true,
                SameSite = SameSiteMode.Strict,
                Path = "/",
                Expires = session.ExpiresAt
            });

        var response = new StartGameResponse(
            SessionKey: GameSessionCredential.GetSessionKey(
                session.SessionId),
            ChallengeNumber: session.ChallengeNumber,
            ScheduledDate: session.ScheduledDate,
            Prompt: session.Prompt,
            TargetCount: session.TargetCount,
            StartedAt: session.StartedAt,
            ExpiresAt: session.ExpiresAt,
            ElapsedTimeMs: session.ElapsedTimeMs)
            {
                Timing = new ServerTimingResponse(
                    requestReceivedAt,
                    _timeProvider.GetUtcNow())
            };

        return StatusCode(
            StatusCodes.Status201Created,
            response);
    }

    [HttpPost("answers")]
    [EnableRateLimiting(RateLimitPolicies.SubmitAnswer)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status410Gone)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<SubmitAnswerResponse>> SubmitAnswer(
        [FromBody] SubmitAnswerRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetSessionId(out var sessionId))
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
    [EnableRateLimiting(RateLimitPolicies.RecoverSession)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status410Gone)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<GameSessionResponse>> GetCurrentSession(
        CancellationToken cancellationToken)
    {
        var requestReceivedAt = _timeProvider.GetUtcNow();

        if (!TryGetSessionId(
            out var sessionId,
            allowMissingKey: true))
        {
            return InvalidSessionCredential();
        }

        var result = await _gameSessionService.GetSessionAsync(
            sessionId,
            cancellationToken);

        if (result.Response is not null)
        {
            result = result with
            {
                Response = result.Response with
                {
                    Timing = new ServerTimingResponse(
                        requestReceivedAt,
                        _timeProvider.GetUtcNow())
                }
            };
        }

        return MapSessionResult(result);
    }

    [HttpPost("give-up")]
    [EnableRateLimiting(RateLimitPolicies.GiveUp)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status410Gone)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<GameSessionResponse>> GiveUp(
        CancellationToken cancellationToken)
    {
        if (!TryGetSessionId(out var sessionId))
        {
            return InvalidSessionCredential();
        }

        var result = await _gameSessionService.GiveUpAsync(
            sessionId,
            cancellationToken);

        return MapSessionResult(result);
    }

    [HttpGet("statistics")]
    [EnableRateLimiting(RateLimitPolicies.Statistics)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status410Gone)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<SessionStatisticsResponse>>
        GetStatistics(
            CancellationToken cancellationToken)
    {
        if (!TryGetSessionId(out var sessionId))
        {
            return InvalidSessionCredential();
        }

        var result =
            await _statisticsQueryService.GetStatisticsAsync(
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

            case SessionOperationOutcome.SessionNotFinished:
                return Problem(
                    statusCode: StatusCodes.Status409Conflict,
                    title: "Game session not finished",
                    detail:
                        "Statistics are available after completing " +
                        "or giving up the game.");

            case SessionOperationOutcome.SessionNotStarted:
                return Problem(
                    statusCode: StatusCodes.Status409Conflict,
                    title: "Game session has not started",
                    detail: "Wait for the starting countdown to finish.");

            default:
                throw new InvalidOperationException(
                    "Unknown session operation outcome.");
        }
    }

    private bool TryReadSessionCookie(out Guid sessionId)
    {
        sessionId = Guid.Empty;

        return Request.Cookies.TryGetValue(
                GameSessionCredential.CookieName,
                out var credential) &&
            Guid.TryParseExact(
                credential,
                "D",
                out sessionId) &&
            sessionId != Guid.Empty;
    }

    private bool TryGetSessionId(
        out Guid sessionId,
        bool allowMissingKey = false)
    {
        if (!TryReadSessionCookie(out sessionId))
        {
            return false;
        }

        if (!Request.Headers.TryGetValue(
                GameSessionCredential.SessionKeyHeader,
                out var suppliedKey))
        {
            return allowMissingKey;
        }

        if (suppliedKey.Count != 1)
        {
            return false;
        }

        var expectedKey =
            GameSessionCredential.GetSessionKey(sessionId);

        return string.Equals(
            suppliedKey[0],
            expectedKey,
            StringComparison.Ordinal);
    }

    private ObjectResult InvalidSessionCredential()
    {
        return Problem(
            statusCode: StatusCodes.Status401Unauthorized,
            title: "Invalid session credential",
            detail: "A valid game session credential is required.");
    }
}