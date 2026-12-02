using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NameTendle.Api.Entities;

namespace NameTendle.Api.Data.Configurations;

public class GameSessionConfiguration
    : IEntityTypeConfiguration<GameSession>
{
    public void Configure(EntityTypeBuilder<GameSession> builder)
    {
        builder.ToTable("game_sessions", table =>
        {
            table.HasCheckConstraint(
                "ck_game_sessions_target_count",
                "target_count IN (10, 20)");

            table.HasCheckConstraint(
                "ck_game_sessions_status",
                "status IN (0, 1, 2, 3)");

            table.HasCheckConstraint(
                "ck_game_sessions_expiration",
                "expires_at > started_at");

            table.HasCheckConstraint(
                "ck_game_sessions_finish_time",
                "finished_at IS NULL OR finished_at >= started_at");

            table.HasCheckConstraint(
                "ck_game_sessions_finish_status",
                """
                (status = 0 AND finished_at IS NULL)
                OR
                (status <> 0 AND finished_at IS NOT NULL)
                """);

            table.HasCheckConstraint(
                "ck_game_sessions_normal_time",
                "normal_completion_ms >= 0");

            table.HasCheckConstraint(
                "ck_game_sessions_hard_time",
                """
                hard_completion_ms IS NULL
                OR
                (
                    target_count = 20
                    AND normal_completion_ms IS NOT NULL
                    AND hard_completion_ms >= normal_completion_ms
                )
                """);

            table.HasCheckConstraint(
                "ck_game_sessions_completion_status",
                """
                (
                    status = 1
                    AND normal_completion_ms IS NOT NULL
                    AND (
                        target_count = 10
                        OR hard_completion_ms IS NOT NULL
                    )
                )
                OR
                (
                    status <> 1
                    AND hard_completion_ms IS NULL
                    AND (
                        target_count = 20
                        OR normal_completion_ms IS NULL
                    )
                )
                """);
        });

        builder.HasKey(session => session.Id);

        builder.HasAlternateKey(session => new
        {
            session.ChallengeId,
            session.Id
        });

        builder.Property(session => session.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(session => session.DailyChallengeId)
            .HasColumnName("daily_challenge_id");

        builder.Property(session => session.ChallengeId)
            .HasColumnName("challenge_id");

        builder.Property(session => session.TargetCount)
            .HasColumnName("target_count");

        builder.Property(session => session.Status)
            .HasColumnName("status")
            .HasConversion<short>();

        builder.Property(session => session.StartedAt)
            .HasColumnName("started_at")
            .HasColumnType("timestamp with time zone");

        builder.Property(session => session.FinishedAt)
            .HasColumnName("finished_at")
            .HasColumnType("timestamp with time zone");

        builder.Property(session => session.ExpiresAt)
            .HasColumnName("expires_at")
            .HasColumnType("timestamp with time zone");

        builder.Property(session => session.NormalCompletionMs)
            .HasColumnName("normal_completion_ms");

        builder.Property(session => session.HardCompletionMs)
            .HasColumnName("hard_completion_ms");

        builder.HasIndex(session => session.ExpiresAt);

        builder.HasOne(session => session.DailyChallenge)
            .WithMany()
            .HasForeignKey(session => new
            {
                session.ChallengeId,
                session.DailyChallengeId
            })
            .HasPrincipalKey(dailyChallenge => new
            {
                dailyChallenge.ChallengeId,
                dailyChallenge.Id
            })
            .OnDelete(DeleteBehavior.Restrict);
    }
}