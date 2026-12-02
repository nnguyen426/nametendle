using System.Data;
using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Data;
using NameTendle.Api.Dtos.GameSessions;
using NameTendle.Api.Entities;
using NameTendle.Api.Models.Answers;
using NameTendle.Api.Models.GameSessions;

namespace NameTendle.Api.Services;

public class GameSessionService
{
    private static readonly TimeSpan SessionLifetime =
        TimeSpan.FromHours(24);

    private readonly NameTendleDbContext _dbContext;
    private readonly TimeProvider _timeProvider;
    private readonly AnswerCatalogService _answerCatalogService;
    private readonly AnswerValidationService _answerValidationService;

    public GameSessionService(
        NameTendleDbContext dbContext,
        TimeProvider timeProvider,
        AnswerCatalogService answerCatalogService,
        AnswerValidationService answerValidationService)
    {
        _dbContext = dbContext;
        _timeProvider = timeProvider;
        _answerCatalogService = answerCatalogService;
        _answerValidationService = answerValidationService;
    }

    public async Task<StartGameResponse?> StartGameAsync(
        int challengeNumber,
        int targetCount,
        CancellationToken cancellationToken)
    {
        if (targetCount is not (10 or 20))
        {
            throw new ArgumentOutOfRangeException(
                nameof(targetCount));
        }

        var today = DateOnly.FromDateTime(
            _timeProvider.GetUtcNow().UtcDateTime);

        var dailyChallenge = await _dbContext.DailyChallenges
            .Where(challenge =>
                challenge.ScheduledDate == today &&
                challenge.Number == challengeNumber)
            .Select(challenge => new
            {
                challenge.Id,
                challenge.ChallengeId,
                challenge.Number,
                challenge.Challenge.Prompt
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (dailyChallenge is null)
        {
            return null;
        }

        var startedAt = _timeProvider.GetUtcNow();

        // The daily challenge may have changed during the query.
        if (DateOnly.FromDateTime(startedAt.UtcDateTime) != today)
        {
            return null;
        }

        var session = new GameSession
        {
            Id = Guid.NewGuid(),
            DailyChallengeId = dailyChallenge.Id,
            ChallengeId = dailyChallenge.ChallengeId,
            TargetCount = (short)targetCount,
            Status = GameSessionStatus.Active,
            StartedAt = startedAt,
            ExpiresAt = startedAt.Add(SessionLifetime)
        };

        _dbContext.GameSessions.Add(session);

        await _dbContext.SaveChangesAsync(cancellationToken);

        return new StartGameResponse(
            SessionId: session.Id,
            ChallengeNumber: dailyChallenge.Number,
            Prompt: dailyChallenge.Prompt,
            TargetCount: session.TargetCount,
            StartedAt: session.StartedAt,
            ExpiresAt: session.ExpiresAt);
    }

    public async Task<SubmitAnswerResult> SubmitAnswerAsync(
        Guid sessionId,
        string input,
        CancellationToken cancellationToken)
    {
        await using var transaction =
            await _dbContext.Database.BeginTransactionAsync(
                IsolationLevel.ReadCommitted,
                cancellationToken);

        var session = await GetSessionForUpdateAsync(
            sessionId,
            cancellationToken);

        if (session is null)
        {
            return new SubmitAnswerResult(
                SubmitAnswerOutcome.SessionNotFound);
        }

        var now = _timeProvider.GetUtcNow();

        if (now >= session.ExpiresAt ||
            session.Status == GameSessionStatus.Expired)
        {
            return new SubmitAnswerResult(
                SubmitAnswerOutcome.SessionExpired);
        }

        var acceptedAnswers = await _dbContext.SessionAnswers
            .Where(answer => answer.SessionId == sessionId)
            .OrderBy(answer => answer.Position)
            .Select(answer => new AcceptedAnswerResponse(
                answer.AnswerId,
                answer.Answer.DisplayName,
                answer.Position))
            .ToListAsync(cancellationToken);

        if (session.Status != GameSessionStatus.Active)
        {
            var closedResponse = CreateSubmissionResponse(
                "closed",
                session,
                acceptedAnswers);

            await transaction.CommitAsync(cancellationToken);

            return new SubmitAnswerResult(
                SubmitAnswerOutcome.Success,
                closedResponse);
        }

        var validAnswers =
            await _answerCatalogService.GetAnswersAsync(
                session.ChallengeId,
                cancellationToken);

        var acceptedAnswerIds = acceptedAnswers
            .Select(answer => answer.Id)
            .ToHashSet();

        var validationResult = _answerValidationService.Validate(
            input,
            validAnswers,
            acceptedAnswerIds);

        var submissionStatus = validationResult.Status switch
        {
            AnswerValidationStatus.Correct => "correct",
            AnswerValidationStatus.Incorrect => "incorrect",
            AnswerValidationStatus.Duplicate => "duplicate",
            _ => throw new InvalidOperationException(
                "Unknown answer validation status.")
        };

        if (validationResult.Status ==
            AnswerValidationStatus.Correct)
        {
            var matchedAnswer = validationResult.Answer
                ?? throw new InvalidOperationException(
                    "A correct result must contain an answer.");

            if (acceptedAnswers.Count >= session.TargetCount)
            {
                throw new InvalidOperationException(
                    "An active session cannot already be complete.");
            }

            var position = (short)(acceptedAnswers.Count + 1);

            var sessionAnswer = new SessionAnswer
            {
                SessionId = session.Id,
                ChallengeId = session.ChallengeId,
                AnswerId = matchedAnswer.Id,
                Position = position
            };

            _dbContext.SessionAnswers.Add(sessionAnswer);

            acceptedAnswers.Add(new AcceptedAnswerResponse(
                matchedAnswer.Id,
                matchedAnswer.DisplayName,
                position));

            RecordCompletionMilestones(
                session,
                acceptedAnswers.Count,
                now);

            await _dbContext.SaveChangesAsync(cancellationToken);
        }

        var response = CreateSubmissionResponse(
            submissionStatus,
            session,
            acceptedAnswers);

        await transaction.CommitAsync(cancellationToken);

        return new SubmitAnswerResult(
            SubmitAnswerOutcome.Success,
            response);
    }

    private async Task<GameSession?> GetSessionForUpdateAsync(
        Guid sessionId,
        CancellationToken cancellationToken)
    {
        var sessions = await _dbContext.GameSessions
            .FromSql($"""
                SELECT *
                FROM game_sessions
                WHERE id = {sessionId}
                FOR UPDATE
                """)
            .AsTracking()
            .ToListAsync(cancellationToken);

        return sessions.SingleOrDefault();
    }

    private static void RecordCompletionMilestones(
        GameSession session,
        int correctCount,
        DateTimeOffset now)
    {
        var elapsedMs = Math.Max(
            0L,
            (long)(now - session.StartedAt).TotalMilliseconds);

        if (session.NormalCompletionMs.HasValue)
        {
            elapsedMs = Math.Max(
                elapsedMs,
                session.NormalCompletionMs.Value);
        }

        if (correctCount == 10 &&
            session.NormalCompletionMs is null)
        {
            session.NormalCompletionMs = elapsedMs;
        }

        if (correctCount == 20 &&
            session.TargetCount == 20 &&
            session.HardCompletionMs is null)
        {
            session.HardCompletionMs = elapsedMs;
        }

        if (correctCount == session.TargetCount)
        {
            session.Status = GameSessionStatus.Completed;

            session.FinishedAt =
                session.StartedAt.AddMilliseconds(elapsedMs);
        }
    }

    private static SubmitAnswerResponse CreateSubmissionResponse(
        string submissionStatus,
        GameSession session,
        List<AcceptedAnswerResponse> acceptedAnswers)
    {
        var sessionStatus = session.Status switch
        {
            GameSessionStatus.Active => "active",
            GameSessionStatus.Completed => "completed",
            GameSessionStatus.GaveUp => "gave-up",
            GameSessionStatus.Expired => "expired",
            _ => throw new InvalidOperationException(
                "Unknown game session status.")
        };

        return new SubmitAnswerResponse(
            Status: submissionStatus,
            SessionStatus: sessionStatus,
            TargetCount: session.TargetCount,
            AcceptedAnswers: acceptedAnswers.AsReadOnly(),
            NormalCompletionTimeMs: session.NormalCompletionMs,
            HardCompletionTimeMs: session.HardCompletionMs,
            FinishedAt: session.FinishedAt);
    }
}