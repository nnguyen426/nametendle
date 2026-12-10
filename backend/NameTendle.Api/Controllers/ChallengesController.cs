using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using NameTendle.Api.Dtos;
using NameTendle.Api.Services;
using NameTendle.Api.Utilities;
using NameTendle.Api.Security;

namespace NameTendle.Api.Controllers;

[ApiController]
[Route("api/challenges")]
public class ChallengesController : ControllerBase
{
    private readonly ChallengeService _challengeService;

    public ChallengesController(ChallengeService challengeService)
    {
        _challengeService = challengeService;
    }

    [HttpGet("today")]
    [EnableRateLimiting(RateLimitPolicies.DailyChallenge)]
    [ResponseCache(
        Location = ResponseCacheLocation.None,
        NoStore = true)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<ChallengeMetadataResponse>> GetToday(
        [FromQuery] string? timeZone,
        CancellationToken cancellationToken)
    {
        var resolvedTimeZone =
            ChallengeCalendar.ResolveTimeZone(timeZone);

        if (resolvedTimeZone is null)
        {
            return BadRequest("Invalid time zone.");
        }

        var challenge = await _challengeService
            .GetTodayChallengeAsync(
                resolvedTimeZone,
                cancellationToken);

        if (challenge is null)
        {
            return NotFound();
        }

        return Ok(challenge);
    }
}