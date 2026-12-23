using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Entities;

namespace NameTendle.Api.Data;

public class NameTendleDbContext : DbContext
{
    public NameTendleDbContext(
        DbContextOptions<NameTendleDbContext> options)
        : base(options)
    {
    }

    public DbSet<Challenge> Challenges => Set<Challenge>();

    public DbSet<DailyChallenge> DailyChallenges =>
        Set<DailyChallenge>();

    public DbSet<Answer> Answers => Set<Answer>();

    public DbSet<AnswerName> AnswerNames => Set<AnswerName>();

    public DbSet<GameSession> GameSessions =>
        Set<GameSession>();

    public DbSet<SessionAnswer> SessionAnswers =>
        Set<SessionAnswer>();

    public DbSet<AnswerStatistic> AnswerStatistics =>
        Set<AnswerStatistic>();

    public DbSet<AnswerTimingStatistic> AnswerTimingStatistics =>
        Set<AnswerTimingStatistic>();

    public DbSet<CompletionHistogramBucket>
        CompletionHistogramBuckets =>
            Set<CompletionHistogramBucket>();

    public DbSet<DailyOutcomeStatistic> DailyOutcomeStatistics =>
        Set<DailyOutcomeStatistic>();

    protected override void OnModelCreating(
        ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.ApplyConfigurationsFromAssembly(
            typeof(NameTendleDbContext).Assembly);
    }
}