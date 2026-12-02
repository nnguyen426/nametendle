namespace NameTendle.Api.Entities;

public class AnswerName
{
    public int ChallengeId { get; set; }

    public int AnswerId { get; set; }

    public required string NormalizedName { get; set; }

    public Answer Answer { get; set; } = null!;
}