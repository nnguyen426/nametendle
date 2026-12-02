using System.ComponentModel.DataAnnotations;

namespace NameTendle.Api.Dtos.GameSessions;

public sealed class StartGameRequest
{
    [Range(1, int.MaxValue)]
    public int ChallengeNumber { get; init; }

    [AllowedValues(10, 20)]
    public int TargetCount { get; init; }
}