namespace NameTendle.Admin.Models;

public sealed class ChallengeFile
{
    public required int SchemaVersion { get; init; }

    public required string? Key { get; init; }

    public required string? Prompt { get; init; }

    public required List<ChallengeAnswerFile?>? Answers
    {
        get;
        init;
    }
}

public sealed class ChallengeAnswerFile
{
    public required string? Name { get; init; }

    public required List<string?>? Aliases { get; init; }
}