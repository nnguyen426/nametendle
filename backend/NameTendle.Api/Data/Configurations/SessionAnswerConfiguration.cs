using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using NameTendle.Api.Entities;

namespace NameTendle.Api.Data.Configurations;

public class SessionAnswerConfiguration
    : IEntityTypeConfiguration<SessionAnswer>
{
    public void Configure(EntityTypeBuilder<SessionAnswer> builder)
    {
        builder.ToTable("session_answers", table =>
        {
            table.HasCheckConstraint(
                "ck_session_answers_position",
                "position BETWEEN 1 AND 20");

            table.HasCheckConstraint(
                "ck_session_answers_elapsed_time",
                "accepted_elapsed_time_ms >= 0");
        });

        builder.HasKey(sessionAnswer => new
        {
            sessionAnswer.SessionId,
            sessionAnswer.AnswerId
        });

        builder.Property(sessionAnswer => sessionAnswer.SessionId)
            .HasColumnName("session_id");

        builder.Property(sessionAnswer => sessionAnswer.ChallengeId)
            .HasColumnName("challenge_id");

        builder.Property(sessionAnswer => sessionAnswer.AnswerId)
            .HasColumnName("answer_id");

        builder.Property(sessionAnswer => sessionAnswer.Position)
            .HasColumnName("position");

        builder.Property(sessionAnswer => sessionAnswer.AcceptedElapsedTimeMs)
            .HasColumnName("accepted_elapsed_time_ms");

        builder.HasIndex(sessionAnswer => new
        {
            sessionAnswer.SessionId,
            sessionAnswer.Position
        })
        .IsUnique();

        builder.HasOne(sessionAnswer => sessionAnswer.GameSession)
            .WithMany(session => session.AcceptedAnswers)
            .HasForeignKey(sessionAnswer => new
            {
                sessionAnswer.ChallengeId,
                sessionAnswer.SessionId
            })
            .HasPrincipalKey(session => new
            {
                session.ChallengeId,
                session.Id
            })
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(sessionAnswer => sessionAnswer.Answer)
            .WithMany()
            .HasForeignKey(sessionAnswer => new
            {
                sessionAnswer.ChallengeId,
                sessionAnswer.AnswerId
            })
            .HasPrincipalKey(answer => new
            {
                answer.ChallengeId,
                answer.Id
            })
            .OnDelete(DeleteBehavior.Restrict);
    }
}