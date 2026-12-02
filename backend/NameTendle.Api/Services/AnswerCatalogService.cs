using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Data;
using NameTendle.Api.Models.Answers;

namespace NameTendle.Api.Services;

public class AnswerCatalogService
{
    private readonly NameTendleDbContext _dbContext;

    public AnswerCatalogService(
        NameTendleDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<IReadOnlyList<AnswerDefinition>>
        GetAnswersAsync(
            int challengeId,
            CancellationToken cancellationToken)
    {
        var rows = await _dbContext.AnswerNames
            .Where(answerName =>
                answerName.ChallengeId == challengeId)
            .Select(answerName => new
            {
                answerName.AnswerId,
                answerName.Answer.DisplayName,
                answerName.NormalizedName
            })
            .ToListAsync(cancellationToken);

        var answers = rows
            .GroupBy(row => new
            {
                row.AnswerId,
                row.DisplayName
            })
            .Select(group => new AnswerDefinition(
                group.Key.AnswerId,
                group.Key.DisplayName,
                Array.AsReadOnly(group
                    .Select(row => row.NormalizedName)
                    .ToArray())))
            .ToArray();

        return Array.AsReadOnly(answers);
    }
}