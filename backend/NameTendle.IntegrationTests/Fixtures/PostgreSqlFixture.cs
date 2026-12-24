using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Data;
using Testcontainers.PostgreSql;
using Xunit;

namespace NameTendle.IntegrationTests.Fixtures;

public sealed class PostgreSqlFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer _container =
        new PostgreSqlBuilder("postgres:16-alpine")
            .WithDatabase("nametendle_test")
            .WithUsername("test")
            .WithPassword("test")
            .Build();

    public string ConnectionString =>
        _container.GetConnectionString();

    public async Task InitializeAsync()
    {
        await _container.StartAsync();

        await using var dbContext = CreateDbContext();

        await dbContext.Database.MigrateAsync();
    }

    public NameTendleDbContext CreateDbContext()
    {
        var options =
            new DbContextOptionsBuilder<NameTendleDbContext>()
                .UseNpgsql(ConnectionString)
                .Options;

        return new NameTendleDbContext(options);
    }

    public async Task ResetAsync()
    {
        await using var dbContext = CreateDbContext();

        await dbContext.Database.ExecuteSqlRawAsync(
            """
            TRUNCATE TABLE
                session_answers,
                game_sessions,
                answer_statistics,
                answer_timing_statistics,
                completion_histogram_buckets,
                daily_outcome_statistics,
                daily_challenges,
                answer_names,
                answers,
                challenges
            RESTART IDENTITY;
            """);
    }

    public async Task DisposeAsync()
    {
        await _container.DisposeAsync();
    }
}