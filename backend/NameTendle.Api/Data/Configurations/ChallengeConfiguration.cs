using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NameTendle.Api.Entities;
using NameTendle.Api.Models.Challenges;

namespace NameTendle.Api.Data.Configurations;

public class ChallengeConfiguration
    : IEntityTypeConfiguration<Challenge>
{
    public void Configure(EntityTypeBuilder<Challenge> builder)
    {
        builder.ToTable("challenges", table =>
        {
            table.HasCheckConstraint(
                "ck_challenges_prompt_not_empty",
                "btrim(prompt) <> ''");
        });

        builder.HasKey(challenge => challenge.Id);

        builder.Property(challenge => challenge.Id)
            .HasColumnName("id");

        builder.Property(challenge => challenge.ImportKey)
            .HasColumnName("import_key")
            .HasMaxLength(ChallengeRules.MaxImportKeyLength);

        builder.HasIndex(challenge => challenge.ImportKey)
            .IsUnique()
            .HasDatabaseName("ux_challenges_import_key");

        builder.Property(challenge => challenge.Prompt)
            .HasColumnName("prompt")
            .HasMaxLength(ChallengeRules.MaxPromptLength)
            .IsRequired();
    }
}