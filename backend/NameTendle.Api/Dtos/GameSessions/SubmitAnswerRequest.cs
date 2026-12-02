using System.ComponentModel.DataAnnotations;
using NameTendle.Api.Models.Answers;

namespace NameTendle.Api.Dtos.GameSessions;

public sealed class SubmitAnswerRequest
{
    [Required]
    [StringLength(AnswerRules.MaxAnswerLength)]
    public string Answer { get; init; } = string.Empty;
}