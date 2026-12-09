using Microsoft.EntityFrameworkCore;
using NameTendle.Admin.Models;
using NameTendle.Admin.Services;
using NameTendle.IntegrationTests.Fixtures;
using Npgsql;
using Xunit;

namespace NameTendle.IntegrationTests.Services;

public class ChallengeImporterTests :
    IClassFixture<PostgreSqlFixture>,
    IAsyncLifetime
{
    private readonly PostgreSqlFixture _fixture;

    public ChallengeImporterTests(
        PostgreSqlFixture fixture)
    {
        _fixture = fixture;
    }

    public Task InitializeAsync()
    {
        return _fixture.ResetAsync();
    }

    public Task DisposeAsync()
    {
        return Task.CompletedTask;
    }

    [Fact]
    public async Task ImportAsync_IdenticalContent_DoesNotDuplicateChallenge()
    {
        var content = CreateChallenge();

        var first = await ImportAsync(content);
        var second = await ImportAsync(content);

        Assert.False(first.AlreadyExists);
        Assert.True(second.AlreadyExists);

        Assert.Equal(
            first.ChallengeId,
            second.ChallengeId);

        await using var dbContext =
            _fixture.CreateDbContext();

        var challenge = Assert.Single(
            await dbContext.Challenges.ToListAsync());

        Assert.Equal(
            first.ChallengeId,
            challenge.Id);

        Assert.Equal(
            "test-challenge",
            challenge.ImportKey);

        Assert.Equal(
            20,
            await dbContext.Answers.CountAsync());

        Assert.Equal(
            40,
            await dbContext.AnswerNames.CountAsync());

        // Importing does not automatically schedule
        // the challenge.
        Assert.Empty(
            await dbContext.DailyChallenges
                .ToListAsync());
    }

    [Fact]
    public async Task ImportAsync_ConflictingContent_PreservesExistingChallenge()
    {
        var original = CreateChallenge();

        var imported = await ImportAsync(original);

        var revised = original with
        {
            Prompt = "Different Prompt"
        };

        var exception =
            await Assert.ThrowsAsync<InvalidOperationException>(
                () => ImportAsync(revised));

        Assert.Contains(
            "different content",
            exception.Message);

        await using var dbContext =
            _fixture.CreateDbContext();

        var challenge = Assert.Single(
            await dbContext.Challenges.ToListAsync());

        Assert.Equal(
            imported.ChallengeId,
            challenge.Id);

        Assert.Equal(
            original.Prompt,
            challenge.Prompt);

        Assert.Equal(
            20,
            await dbContext.Answers.CountAsync());

        Assert.Equal(
            40,
            await dbContext.AnswerNames.CountAsync());
    }

    [Fact]
    public async Task ImportAsync_DatabaseFailure_RollsBackEntireImport()
    {
        var content = CreateChallenge();

        var answers = content.Answers.ToArray();

        // Deliberately bypass the file validator and
        // introduce a database constraint violation.
        answers[^1] = answers[^1] with
        {
            NormalizedNames = new[]
            {
                "answer 20",
                " "
            }
        };

        var invalid = content with
        {
            Answers = answers
        };

        var exception =
            await Assert.ThrowsAsync<DbUpdateException>(
                () => ImportAsync(invalid));

        var postgresException =
            Assert.IsType<PostgresException>(
                exception.InnerException);

        Assert.Equal(
            PostgresErrorCodes.CheckViolation,
            postgresException.SqlState);

        Assert.Equal(
            "ck_answer_names_normalized_name_not_empty",
            postgresException.ConstraintName);

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Empty(
            await dbContext.Challenges.ToListAsync());

        Assert.Empty(
            await dbContext.Answers.ToListAsync());

        Assert.Empty(
            await dbContext.AnswerNames.ToListAsync());

        // A valid import should still work afterward.
        var retried = await ImportAsync(content);

        Assert.False(retried.AlreadyExists);

        Assert.Equal(
            1,
            await dbContext.Challenges.CountAsync());

        Assert.Equal(
            20,
            await dbContext.Answers.CountAsync());

        Assert.Equal(
            40,
            await dbContext.AnswerNames.CountAsync());
    }

    private async Task<ChallengeImportResult> ImportAsync(
        ValidatedChallenge content)
    {
        await using var dbContext =
            _fixture.CreateDbContext();

        var importer = new ChallengeImporter(
            dbContext);

        return await importer.ImportAsync(content);
    }

    private static ValidatedChallenge CreateChallenge()
    {
        var answers = Enumerable.Range(1, 20)
            .Select(index => new ValidatedAnswer(
                $"Answer {index:D2}",
                new[]
                {
                    $"answer {index:D2}",
                    $"alias {index:D2}"
                }))
            .ToArray();

        return new ValidatedChallenge(
            "test-challenge",
            "Test Challenge",
            answers);
    }
}