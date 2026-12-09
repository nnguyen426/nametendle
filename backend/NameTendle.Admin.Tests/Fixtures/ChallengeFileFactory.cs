using NameTendle.Admin.Models;

namespace NameTendle.Admin.Tests.Fixtures;

internal static class ChallengeFileFactory
{
    public static ChallengeFile Create(
        int schemaVersion = 1,
        string? key = "test-challenge",
        string? prompt = "Test Challenge",
        int answerCount = 40)
    {
        return new ChallengeFile
        {
            SchemaVersion = schemaVersion,
            Key = key,
            Prompt = prompt,
            Answers = Enumerable.Range(1, answerCount)
                .Select(index => (ChallengeAnswerFile?)
                    CreateAnswer($"Answer {index}"))
                .ToList()
        };
    }

    public static ChallengeAnswerFile CreateAnswer(
        string? name,
        params string?[] aliases)
    {
        return new ChallengeAnswerFile
        {
            Name = name,
            Aliases = aliases.ToList()
        };
    }
}