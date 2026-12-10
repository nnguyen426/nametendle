using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NameTendle.Api.Entities;
using NameTendle.Api.Models.Answers;

namespace NameTendle.Api.Data.Configurations;

public class AnswerNameConfiguration
    : IEntityTypeConfiguration<AnswerName>
{
    public void Configure(EntityTypeBuilder<AnswerName> builder)
    {
        builder.ToTable("answer_names", table =>
        {
            table.HasCheckConstraint(
                "ck_answer_names_normalized_name_not_empty",
                "btrim(normalized_name) <> ''");
        });

        builder.HasKey(answerName => new
        {
            answerName.ChallengeId,
            answerName.NormalizedName
        });

        builder.Property(answerName => answerName.ChallengeId)
            .HasColumnName("challenge_id");

        builder.Property(answerName => answerName.AnswerId)
            .HasColumnName("answer_id");

        builder.Property(answerName => answerName.NormalizedName)
            .HasColumnName("normalized_name")
            .HasMaxLength(AnswerRules.MaxAnswerLength)
            .IsRequired();

        builder.HasOne(answerName => answerName.Answer)
            .WithMany(answer => answer.Names)
            .HasForeignKey(answerName => new
            {
                answerName.ChallengeId,
                answerName.AnswerId
            })
            .HasPrincipalKey(answer => new
            {
                answer.ChallengeId,
                answer.Id
            })
            .OnDelete(DeleteBehavior.Cascade);
    }
}