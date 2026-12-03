using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NameTendle.Api.Entities;

namespace NameTendle.Api.Data.Configurations;

public class AnswerStatisticConfiguration
    : IEntityTypeConfiguration<AnswerStatistic>
{
    public void Configure(
        EntityTypeBuilder<AnswerStatistic> builder)
    {
        builder.ToTable("answer_statistics", table =>
        {
            table.HasCheckConstraint(
                "ck_answer_statistics_nonnegative_counts",
                """
                normal_count >= 0
                AND hard_count >= 0
                AND overall_count >= 0
                """);

            table.HasCheckConstraint(
                "ck_answer_statistics_overall_count",
                """
                overall_count >= normal_count
                AND overall_count >= hard_count
                AND overall_count - normal_count <= hard_count
                """);
        });

        builder.HasKey(statistic => new
        {
            statistic.DailyChallengeId,
            statistic.AnswerId
        });

        builder.Property(statistic => statistic.DailyChallengeId)
            .HasColumnName("daily_challenge_id");

        builder.Property(statistic => statistic.ChallengeId)
            .HasColumnName("challenge_id");

        builder.Property(statistic => statistic.AnswerId)
            .HasColumnName("answer_id");

        builder.Property(statistic => statistic.NormalCount)
            .HasColumnName("normal_count")
            .HasDefaultValue(0L);

        builder.Property(statistic => statistic.HardCount)
            .HasColumnName("hard_count")
            .HasDefaultValue(0L);

        builder.Property(statistic => statistic.OverallCount)
            .HasColumnName("overall_count")
            .HasDefaultValue(0L);

        builder.HasOne(statistic => statistic.DailyChallenge)
            .WithMany()
            .HasForeignKey(statistic => new
            {
                statistic.ChallengeId,
                statistic.DailyChallengeId
            })
            .HasPrincipalKey(dailyChallenge => new
            {
                dailyChallenge.ChallengeId,
                dailyChallenge.Id
            })
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(statistic => statistic.Answer)
            .WithMany()
            .HasForeignKey(statistic => new
            {
                statistic.ChallengeId,
                statistic.AnswerId
            })
            .HasPrincipalKey(answer => new
            {
                answer.ChallengeId,
                answer.Id
            })
            .OnDelete(DeleteBehavior.Restrict);
    }
}