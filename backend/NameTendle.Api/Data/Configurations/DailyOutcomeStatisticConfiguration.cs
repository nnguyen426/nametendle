using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NameTendle.Api.Entities;

namespace NameTendle.Api.Data.Configurations;

public class DailyOutcomeStatisticConfiguration
    : IEntityTypeConfiguration<DailyOutcomeStatistic>
{
    public void Configure(
        EntityTypeBuilder<DailyOutcomeStatistic> builder)
    {
        builder.ToTable("daily_outcome_statistics", table =>
        {
            table.HasCheckConstraint(
                "ck_daily_outcomes_target_count",
                "target_count IN (10, 20)");

            table.HasCheckConstraint(
                "ck_daily_outcomes_unfinished_count",
                "unfinished_count >= 0");

            table.HasCheckConstraint(
                "ck_daily_outcomes_finalized_session_count",
                "finalized_session_count >= 0");
        });

        builder.HasKey(statistic => new
        {
            statistic.DailyChallengeId,
            statistic.TargetCount
        });

        builder.Property(statistic => statistic.DailyChallengeId)
            .HasColumnName("daily_challenge_id");

        builder.Property(statistic => statistic.TargetCount)
            .HasColumnName("target_count");

        builder.Property(statistic => statistic.UnfinishedCount)
            .HasColumnName("unfinished_count")
            .HasDefaultValue(0L);

        builder.Property(statistic => statistic.FinalizedSessionCount)
            .HasColumnName("finalized_session_count")
            .HasDefaultValue(0L);

        builder.HasOne(statistic => statistic.DailyChallenge)
            .WithMany()
            .HasForeignKey(statistic => statistic.DailyChallengeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}