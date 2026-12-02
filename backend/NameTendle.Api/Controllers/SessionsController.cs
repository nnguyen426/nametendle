using Microsoft.AspNetCore.Mvc;
using NameTendle.Api.Dtos.GameSessions;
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
}