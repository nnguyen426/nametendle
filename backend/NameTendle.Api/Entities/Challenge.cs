namespace NameTendle.Api.Entities;

public class Challenge
{
    public int Id { get; set; }

    public string? ImportKey { get; set; }

    public required string Prompt { get; set; }

    public ICollection<Answer> Answers { get; } =
        new List<Answer>();

    public ICollection<DailyChallenge> DailyChallenges { get; } =
        new List<DailyChallenge>();
}