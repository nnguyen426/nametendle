namespace NameTendle.Api.Entities;

public class Answer
{
    public int Id { get; set; }

    public int ChallengeId { get; set; }

    public required string DisplayName { get; set; }

    public Challenge Challenge { get; set; } = null!;

    public ICollection<AnswerName> Names { get; } =
        new List<AnswerName>();
}