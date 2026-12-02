namespace NameTendle.Api.Models.Answers;

public sealed record AnswerValidationResult(
    AnswerValidationStatus Status,
    AnswerDefinition? Answer = null
);