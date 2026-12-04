namespace NameTendle.Admin.Models;

public sealed record ValidatedAnswer(
    string DisplayName,
    IReadOnlyList<string> NormalizedNames
);

public sealed record ValidatedChallenge(
    string ImportKey,
    string Prompt,
    IReadOnlyList<ValidatedAnswer> Answers
);

public sealed record ChallengeValidationResult(
    ValidatedChallenge? Challenge,
    IReadOnlyList<string> Errors,
    IReadOnlyList<string> Warnings
)
{
    public bool IsValid =>
        Challenge is not null && Errors.Count == 0;
}