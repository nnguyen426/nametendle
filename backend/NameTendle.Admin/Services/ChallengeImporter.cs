using Microsoft.EntityFrameworkCore;
using NameTendle.Admin.Models;
using NameTendle.Api.Data;
using NameTendle.Api.Entities;

namespace NameTendle.Admin.Services;

public sealed record ChallengeImportResult(
    int ChallengeId,
    bool AlreadyExists
);

public sealed class ChallengeImporter
{
    private readonly NameTendleDbContext _dbContext;

    public ChallengeImporter(
        NameTendleDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<ChallengeImportResult> ImportAsync(
        ValidatedChallenge content,
        CancellationToken cancellationToken = default)
    {
        var existing = await _dbContext.Challenges
            .AsNoTracking()
            .Include(challenge => challenge.Answers)
            .ThenInclude(answer => answer.Names)
            .SingleOrDefaultAsync(
                challenge =>
                    challenge.ImportKey == content.ImportKey,
                cancellationToken);

        if (existing is not null)
        {
            if (!HasIdenticalContent(existing, content))
            {
                throw new InvalidOperationException(
                    $"Challenge '{content.ImportKey}' already " +
                    "exists with different content. " +
                    "Use a new import key for a revised challenge.");
            }

            return new ChallengeImportResult(
                existing.Id,
                AlreadyExists: true);
        }

        await using var transaction =
            await _dbContext.Database.BeginTransactionAsync(
                cancellationToken);

        // Create the reusable challenge.
        var challenge = new Challenge
        {
            ImportKey = content.ImportKey,
            Prompt = content.Prompt
        };

        _dbContext.Challenges.Add(challenge);

        await _dbContext.SaveChangesAsync(
            cancellationToken);

        // Create canonical answers.
        var answers = content.Answers
            .Select(answer => new Answer
            {
                ChallengeId = challenge.Id,
                DisplayName = answer.DisplayName
            })
            .ToArray();

        _dbContext.Answers.AddRange(answers);

        await _dbContext.SaveChangesAsync(
            cancellationToken);

        // Create normalized canonical names and aliases.
        var answerNames = new List<AnswerName>();

        for (var i = 0; i < answers.Length; i++)
        {
            foreach (
                var normalizedName
                in content.Answers[i].NormalizedNames)
            {
                answerNames.Add(new AnswerName
                {
                    ChallengeId = challenge.Id,
                    AnswerId = answers[i].Id,
                    NormalizedName = normalizedName
                });
            }
        }

        _dbContext.AnswerNames.AddRange(answerNames);

        await _dbContext.SaveChangesAsync(
            cancellationToken);

        await transaction.CommitAsync(
            cancellationToken);

        return new ChallengeImportResult(
            challenge.Id,
            AlreadyExists: false);
    }

    private static bool HasIdenticalContent(
        Challenge existing,
        ValidatedChallenge incoming)
    {
        if (
            existing.Prompt != incoming.Prompt ||
            existing.Answers.Count != incoming.Answers.Count)
        {
            return false;
        }

        var existingAnswers = existing.Answers
            .OrderBy(
                answer => answer.DisplayName,
                StringComparer.Ordinal)
            .ToArray();

        var incomingAnswers = incoming.Answers
            .OrderBy(
                answer => answer.DisplayName,
                StringComparer.Ordinal)
            .ToArray();

        for (var i = 0; i < existingAnswers.Length; i++)
        {
            var stored = existingAnswers[i];
            var proposed = incomingAnswers[i];

            if (stored.DisplayName != proposed.DisplayName)
            {
                return false;
            }

            var storedNames = new HashSet<string>(
                stored.Names.Select(
                    name => name.NormalizedName),
                StringComparer.Ordinal);

            if (!storedNames.SetEquals(
                    proposed.NormalizedNames))
            {
                return false;
            }
        }

        return true;
    }
}