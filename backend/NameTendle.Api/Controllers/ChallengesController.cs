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
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult<ChallengeResponse> GetToday()
    {
        var challenge = _challengeService.GetTodayChallenge();

        return Ok(challenge);
    }
}