using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NameTendle.Api.Entities;

namespace NameTendle.Api.Data.Configurations;

public class AnswerTimingStatisticConfiguration
    : IEntityTypeConfiguration<AnswerTimingStatistic>
{
    public void Configure(
        EntityTypeBuilder<AnswerTimingStatistic> builder)
    {
        builder.ToTable("answer_timing_statistics", table =>
        {
            table.HasCheckConstraint(
                "ck_answer_timing_position",
                "position BETWEEN 1 AND 20");

            table.HasCheckConstraint(
                "ck_answer_timing_total_interval",
                "total_interval_ms >= 0");

            table.HasCheckConstraint(
                "ck_answer_timing_sample_count",
                "sample_count > 0");
        });

        builder.HasKey(statistic => new
        {
            statistic.DailyChallengeId,
            statistic.Position
        });

        builder.Property(statistic => statistic.DailyChallengeId)
            .HasColumnName("daily_challenge_id");

        builder.Property(statistic => statistic.Position)
            .HasColumnName("position");

        builder.Property(statistic => statistic.TotalIntervalMs)
            .HasColumnName("total_interval_ms");

        builder.Property(statistic => statistic.SampleCount)
            .HasColumnName("sample_count");

        builder.HasOne(statistic => statistic.DailyChallenge)
            .WithMany()
            .HasForeignKey(statistic => statistic.DailyChallengeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}