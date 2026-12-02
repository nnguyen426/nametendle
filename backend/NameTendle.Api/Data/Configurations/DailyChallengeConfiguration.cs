using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NameTendle.Api.Entities;

namespace NameTendle.Api.Data.Configurations;

public class DailyChallengeConfiguration
    : IEntityTypeConfiguration<DailyChallenge>
{
    public void Configure(EntityTypeBuilder<DailyChallenge> builder)
    {
        builder.ToTable("daily_challenges", table =>
        {
            table.HasCheckConstraint(
                "ck_daily_challenges_number_positive",
                "number > 0");
        });

        builder.HasKey(dailyChallenge => dailyChallenge.Id);

        builder.HasAlternateKey(dailyChallenge => new
        {
            dailyChallenge.ChallengeId,
            dailyChallenge.Id
        });

        builder.Property(dailyChallenge => dailyChallenge.Id)
            .HasColumnName("id");

        builder.Property(dailyChallenge => dailyChallenge.ChallengeId)
            .HasColumnName("challenge_id");

        builder.Property(dailyChallenge => dailyChallenge.Number)
            .HasColumnName("number")
            .IsRequired();

        builder.Property(dailyChallenge => dailyChallenge.ScheduledDate)
            .HasColumnName("scheduled_date")
            .HasColumnType("date")
            .IsRequired();

        builder.HasIndex(dailyChallenge => dailyChallenge.Number)
            .IsUnique();

        builder.HasIndex(dailyChallenge => dailyChallenge.ScheduledDate)
            .IsUnique();

        builder.HasOne(dailyChallenge => dailyChallenge.Challenge)
            .WithMany(challenge => challenge.DailyChallenges)
            .HasForeignKey(dailyChallenge => dailyChallenge.ChallengeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}