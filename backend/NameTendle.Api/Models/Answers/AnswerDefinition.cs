namespace NameTendle.Api.Models.Answers;

public sealed record AnswerDefinition(
    int Id,
    string DisplayName,
    IReadOnlyList<string> NormalizedNames
);