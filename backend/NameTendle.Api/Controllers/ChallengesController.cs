using Microsoft.AspNetCore.Mvc;
using NameTendle.Api.Dtos;
using NameTendle.Api.Services;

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
    [ResponseCache(
        Location = ResponseCacheLocation.None,
        NoStore = true)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ChallengeMetadataResponse>> GetToday(
        CancellationToken cancellationToken)
    {
        var challenge = await _challengeService
            .GetTodayChallengeAsync(cancellationToken);

        if (challenge is null)
        {
            return NotFound();
        }

        return Ok(challenge);
    }
}