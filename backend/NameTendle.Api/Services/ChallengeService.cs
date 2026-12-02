using NameTendle.Api.Dtos;

namespace NameTendle.Api.Services;

public class ChallengeService
{
    public ChallengeResponse GetTodayChallenge()
    {
        return new ChallengeResponse(
            Number: 1,
            Prompt: "Fast food chains that serve burgers"
        );
    }
}