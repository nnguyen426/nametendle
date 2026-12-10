using System.Text.RegularExpressions;
using NameTendle.Admin.Models;
using NameTendle.Api.Models.Answers;
using NameTendle.Api.Models.Challenges;
using NameTendle.Api.Utilities;

namespace NameTendle.Admin.Services;

public static class ChallengeFileValidator
{
    private const int SupportedSchemaVersion = 1;
    private const int MinimumAnswerCount = 20;

    public static ChallengeValidationResult Validate(
        ChallengeFile file)
    {
        var errors = new List<string>();
        var warnings = new List<string>();

        if (file.SchemaVersion != SupportedSchemaVersion)
        {
            errors.Add(
                $"Unsupported schema version: {file.SchemaVersion}.");
        }

        var key = file.Key ?? string.Empty;
        var prompt = file.Prompt?.Trim() ?? string.Empty;

        if (
            key.Length > ChallengeRules.MaxImportKeyLength ||
            !Regex.IsMatch(
                key,
                @"\A[a-z0-9]+(?:-[a-z0-9]+)*\z"))
        {
            errors.Add(
                "Challenge key must contain lowercase letters, " +
                "numbers and single separating hyphens, " +
                $"with a maximum length of {ChallengeRules.MaxImportKeyLength}.");
        }

        if (
            string.IsNullOrWhiteSpace(prompt) ||
            prompt.Length > ChallengeRules.MaxPromptLength ||
            prompt.Any(char.IsControl))
        {
            errors.Add(
                $"Prompt must contain between 1 and " +
                $"{ChallengeRules.MaxPromptLength} characters " +
                "and no control characters.");
        }

        var validatedAnswers = new List<ValidatedAnswer>();

        var nameOwners =
            new Dictionary<string, string>(
                StringComparer.Ordinal);

        var sourceAnswers = file.Answers;

        if (sourceAnswers is null)
        {
            errors.Add("Answers must be an array.");
            return new ChallengeValidationResult(
                null, errors, warnings);
        }

        for (var i = 0; i < sourceAnswers.Count; i++)
        {
            var answer = sourceAnswers[i];
            var location = $"Answer #{i + 1}";

            if (answer is null)
            {
                errors.Add($"{location} cannot be null.");
                continue;
            }

            var canonicalName = NormalizeName(
                answer.Name,
                location,
                errors);

            if (canonicalName is null)
            {
                continue;
            }

            var displayName = answer.Name!.Trim();

            var owner =
                $"{location} ({displayName})";

            var normalizedNames =
                new HashSet<string>(
                    StringComparer.Ordinal);

            AddName(canonicalName);

            if (answer.Aliases is null)
            {
                errors.Add(
                    $"{owner}: aliases must be an array.");
            }
            else
            {
                for (
                    var aliasIndex = 0;
                    aliasIndex < answer.Aliases.Count;
                    aliasIndex++)
                {
                    var normalizedAlias = NormalizeName(
                        answer.Aliases[aliasIndex],
                        $"{owner}, alias #{aliasIndex + 1}",
                        errors);

                    if (normalizedAlias is not null)
                    {
                        AddName(normalizedAlias);
                    }
                }
            }

            validatedAnswers.Add(
                new ValidatedAnswer(
                    displayName,
                    normalizedNames
                        .OrderBy(
                            name => name,
                            StringComparer.Ordinal)
                        .ToArray()));

            void AddName(string normalizedName)
            {
                if (!normalizedNames.Add(normalizedName))
                {
                    warnings.Add(
                        $"{owner}: redundant name " +
                        $"'{normalizedName}' was deduplicated.");

                    return;
                }

                if (!nameOwners.TryAdd(
                        normalizedName,
                        owner))
                {
                    errors.Add(
                        $"Conflicting normalized name " +
                        $"'{normalizedName}' belongs to both " +
                        $"{nameOwners[normalizedName]} and {owner}.");
                }
            }
        }

        if (validatedAnswers.Count < MinimumAnswerCount)
        {
            errors.Add(
                $"A challenge requires at least " +
                $"{MinimumAnswerCount} distinct canonical answers.");
        }

        if (errors.Count > 0)
        {
            return new ChallengeValidationResult(
                null,
                errors,
                warnings);
        }

        if (validatedAnswers.Count < 40)
        {
            warnings.Add(
                "The catalog contains fewer than 40 answers. " +
                "Consider expanding it before scheduling.");
        }

        var challenge = new ValidatedChallenge(
            key,
            prompt,
            validatedAnswers);

        return new ChallengeValidationResult(
            challenge,
            errors,
            warnings);
    }

    private static string? NormalizeName(
        string? value,
        string location,
        List<string> errors)
    {
        if (
            string.IsNullOrWhiteSpace(value) ||
            value.Length > AnswerRules.MaxAnswerLength ||
            value.Any(char.IsControl))
        {
            errors.Add(
                $"{location}: name must contain between " +
                $"1 and {AnswerRules.MaxAnswerLength} characters " +
                "and no control characters.");

            return null;
        }

        string normalized;

        try
        {
            normalized = AnswerNormalizer.Normalize(value);
        }
        catch (ArgumentException)
        {
            errors.Add(
                $"{location}: name contains invalid Unicode.");

            return null;
        }

        if (
            string.IsNullOrWhiteSpace(normalized) ||
            normalized.Length > AnswerRules.MaxAnswerLength)
        {
            errors.Add(
                $"{location}: normalized name is empty " +
                "or exceeds the permitted length.");

            return null;
        }

        return normalized;
    }
}