using NameTendle.Api.Models.Answers;
using NameTendle.Api.Utilities;

namespace NameTendle.Api.Services;

public class AnswerValidationService
{
    public const int MaxAnswerLength = 200;

    private const int MinFuzzyMatchLength = 6;
    private const int MaxEditDistance = 1;

    public AnswerValidationResult Validate(
        string input,
        IReadOnlyList<AnswerDefinition> validAnswers,
        IReadOnlySet<int> acceptedAnswerIds)
    {
        if (input.Length > MaxAnswerLength)
        {
            return new AnswerValidationResult(
                AnswerValidationStatus.Incorrect);
        }

        string normalizedInput;

        try
        {
            normalizedInput = AnswerNormalizer.Normalize(input);
        }
        catch (ArgumentException)
        {
            // Reject malformed Unicode input.
            return new AnswerValidationResult(
                AnswerValidationStatus.Incorrect);
        }

        if (normalizedInput.Length > MaxAnswerLength)
        {
            return new AnswerValidationResult(
                AnswerValidationStatus.Incorrect);
        }

        var matchedAnswer = FindMatchingAnswer(
            normalizedInput,
            validAnswers);

        if (matchedAnswer is null)
        {
            return new AnswerValidationResult(
                AnswerValidationStatus.Incorrect);
        }

        if (acceptedAnswerIds.Contains(matchedAnswer.Id))
        {
            return new AnswerValidationResult(
                AnswerValidationStatus.Duplicate);
        }

        return new AnswerValidationResult(
            AnswerValidationStatus.Correct,
            matchedAnswer);
    }

    private static AnswerDefinition? FindMatchingAnswer(
        string input,
        IReadOnlyList<AnswerDefinition> validAnswers)
    {
        if (string.IsNullOrEmpty(input))
        {
            return null;
        }

        // Prioritize exact matches.
        var exactMatches = validAnswers
            .Where(answer => answer.NormalizedNames
                .Contains(input, StringComparer.Ordinal))
            .Take(2)
            .ToArray();

        if (exactMatches.Length == 1)
        {
            return exactMatches[0];
        }

        // Reject ambiguous exact matches.
        if (exactMatches.Length > 1)
        {
            return null;
        }

        // Short inputs must match exactly.
        if (input.Length < MinFuzzyMatchLength)
        {
            return null;
        }

        var fuzzyMatches = validAnswers
            .Where(answer => answer.NormalizedNames
                .Any(name => IsFuzzyMatch(input, name)))
            .Take(2)
            .ToArray();

        // Accept only unambiguous fuzzy matches.
        return fuzzyMatches.Length == 1
            ? fuzzyMatches[0]
            : null;
    }

    private static bool IsFuzzyMatch(
        string input,
        string name)
    {
        if (name.Length < MinFuzzyMatchLength)
        {
            return false;
        }

        if (Math.Abs(input.Length - name.Length) >
            MaxEditDistance)
        {
            return false;
        }

        return EditDistance.Calculate(input, name) <=
            MaxEditDistance;
    }
}