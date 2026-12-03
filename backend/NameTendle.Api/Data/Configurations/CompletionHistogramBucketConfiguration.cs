using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NameTendle.Api.Entities;

namespace NameTendle.Api.Data.Configurations;

public class CompletionHistogramBucketConfiguration
    : IEntityTypeConfiguration<CompletionHistogramBucket>
{
    public void Configure(
        EntityTypeBuilder<CompletionHistogramBucket> builder)
    {
        builder.ToTable("completion_histogram_buckets", table =>
        {
            table.HasCheckConstraint(
                "ck_histogram_target_count",
                "target_count IN (10, 20)");

            table.HasCheckConstraint(
                "ck_histogram_bucket_index",
                "bucket_index BETWEEN 0 AND 12");

            table.HasCheckConstraint(
                "ck_histogram_completion_count",
                "completion_count >= 0");
        });

        builder.HasKey(bucket => new
        {
            bucket.DailyChallengeId,
            bucket.TargetCount,
            bucket.BucketIndex
        });

        builder.Property(bucket => bucket.DailyChallengeId)
            .HasColumnName("daily_challenge_id");

        builder.Property(bucket => bucket.TargetCount)
            .HasColumnName("target_count");

        builder.Property(bucket => bucket.BucketIndex)
            .HasColumnName("bucket_index");

        builder.Property(bucket => bucket.CompletionCount)
            .HasColumnName("completion_count")
            .HasDefaultValue(0L);

        builder.HasOne(bucket => bucket.DailyChallenge)
            .WithMany()
            .HasForeignKey(bucket => bucket.DailyChallengeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}