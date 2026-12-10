using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NameTendle.Api.Entities;
using NameTendle.Api.Models.Answers;

namespace NameTendle.Api.Data.Configurations;

public class AnswerConfiguration
    : IEntityTypeConfiguration<Answer>
{
    public void Configure(EntityTypeBuilder<Answer> builder)
    {
        builder.ToTable("answers", table =>
        {
            table.HasCheckConstraint(
                "ck_answers_display_name_not_empty",
                "btrim(display_name) <> ''");
        });

        builder.HasKey(answer => answer.Id);

        builder.HasAlternateKey(answer => new
        {
            answer.ChallengeId,
            answer.Id
        });

        builder.Property(answer => answer.Id)
            .HasColumnName("id");

        builder.Property(answer => answer.ChallengeId)
            .HasColumnName("challenge_id");

        builder.Property(answer => answer.DisplayName)
            .HasColumnName("display_name")
            .HasMaxLength(AnswerRules.MaxAnswerLength)
            .IsRequired();

        builder.HasOne(answer => answer.Challenge)
            .WithMany(challenge => challenge.Answers)
            .HasForeignKey(answer => answer.ChallengeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}