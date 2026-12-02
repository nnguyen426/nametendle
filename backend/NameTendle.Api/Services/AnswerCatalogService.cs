using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using NameTendle.Api.Data;
using NameTendle.Api.Models.Answers;

namespace NameTendle.Api.Services;

public class AnswerCatalogService
{
    private static readonly TimeSpan AbsoluteExpiration =
        TimeSpan.FromHours(6);

    private static readonly TimeSpan SlidingExpiration =
        TimeSpan.FromMinutes(30);

    private readonly NameTendleDbContext _dbContext;
    private readonly IMemoryCache _memoryCache;

    public AnswerCatalogService(
        NameTendleDbContext dbContext,
        IMemoryCache memoryCache)
    {
        _dbContext = dbContext;
        _memoryCache = memoryCache;
    }

    public async Task<IReadOnlyList<AnswerDefinition>>
        GetAnswersAsync(
            int challengeId,
            CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var cacheKey = GetCacheKey(challengeId);

        if (_memoryCache.TryGetValue<IReadOnlyList<AnswerDefinition>>(
                cacheKey,
                out var cachedAnswers) &&
            cachedAnswers is not null)
        {
            return cachedAnswers;
        }

        var answers = await LoadAnswersAsync(
            challengeId,
            cancellationToken);

        if (answers.Count > 0)
        {
            var cacheOptions = new MemoryCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = AbsoluteExpiration,
                SlidingExpiration = SlidingExpiration
            };

            _memoryCache.Set(
                cacheKey,
                answers,
                cacheOptions);
        }

        return answers;
    }

    public void Invalidate(int challengeId)
    {
        _memoryCache.Remove(GetCacheKey(challengeId));
    }

    private async Task<IReadOnlyList<AnswerDefinition>>
        LoadAnswersAsync(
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

    private static string GetCacheKey(int challengeId)
    {
        return $"answer-catalog:{challengeId}";
    }
}