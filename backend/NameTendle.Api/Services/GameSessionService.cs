using System.Data;
using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Data;
using NameTendle.Api.Dtos.GameSessions;
using NameTendle.Api.Entities;
using NameTendle.Api.Models.Answers;
using NameTendle.Api.Models.GameSessions;
using NameTendle.Api.Models.Statistics;
using NameTendle.Api.Security;
using NameTendle.Api.Utilities;

namespace NameTendle.Api.Services;

public class GameSessionService
{
    private static readonly TimeSpan SessionLifetime =
        TimeSpan.FromHours(24);

    private static readonly TimeSpan StartCountdown =
        TimeSpan.FromSeconds(3);

    private readonly NameTendleDbContext _dbContext;
    private readonly TimeProvider _timeProvider;
    private readonly AnswerCatalogService _answerCatalogService;
    private readonly AnswerValidationService _answerValidationService;
    private readonly StatisticsAggregationService _statisticsAggregationService;

    public GameSessionService(
        NameTendleDbContext dbContext,
        TimeProvider timeProvider,
        AnswerCatalogService answerCatalogService,
        AnswerValidationService answerValidationService,
        StatisticsAggregationService statisticsAggregationService)
    {
        _dbContext = dbContext;
        _timeProvider = timeProvider;
        _answerCatalogService = answerCatalogService;
        _answerValidationService = answerValidationService;
        _statisticsAggregationService = statisticsAggregationService;
    }

    public Task<bool> SessionMatchesChallengeAsync(
        Guid sessionId,
        int challengeNumber,
        CancellationToken cancellationToken)
    {
        return _dbContext.GameSessions
            .AnyAsync(
                session =>
                    session.Id == sessionId &&
                    session.DailyChallenge.Number == challengeNumber,
                cancellationToken);
    }

    public async Task<StartedGame?> StartGameAsync(
        int challengeNumber,
        int targetCount,
        TimeZoneInfo timeZone,
        CancellationToken cancellationToken)
    {
        if (targetCount is not (10 or 20))
        {
            throw new ArgumentOutOfRangeException(
                nameof(targetCount));
        }

        var today = ChallengeCalendar.GetDate(
            _timeProvider.GetUtcNow(),
            timeZone);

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

        // Warm the answer catalog before scheduling the start.
        await _answerCatalogService.GetAnswersAsync(
            dailyChallenge.ChallengeId,
            cancellationToken);

        var readyAt = _timeProvider.GetUtcNow();

        // The daily challenge may have changed during preparation.
        if (ChallengeCalendar.GetDate(readyAt, timeZone) != today)
        {
            return null;
        }

        var startedAt = readyAt.Add(StartCountdown);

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

        var elapsedTimeMs = CalculateElapsedTimeMs(
            session.StartedAt,
            _timeProvider.GetUtcNow(),
            null);

        return new StartedGame(
            SessionId: session.Id,
            ChallengeNumber: dailyChallenge.Number,
            ScheduledDate: today,
            Prompt: dailyChallenge.Prompt,
            TargetCount: session.TargetCount,
            StartedAt: session.StartedAt,
            ExpiresAt: session.ExpiresAt,
            ElapsedTimeMs: elapsedTimeMs);
    }

    public async Task<SessionOperationResult<SubmitAnswerResponse>> SubmitAnswerAsync(
        Guid sessionId,
        string input,
        CancellationToken cancellationToken)
    {
        var receivedAt = _timeProvider.GetUtcNow();

        await using var transaction =
            await _dbContext.Database.BeginTransactionAsync(
                IsolationLevel.ReadCommitted,
                cancellationToken);

        var session = await GetSessionForUpdateAsync(
            sessionId,
            cancellationToken);

        if (session is null)
        {
            return new SessionOperationResult<SubmitAnswerResponse>(
                SessionOperationOutcome.SessionNotFound);
        }

        var now = _timeProvider.GetUtcNow();

        if (now >= session.ExpiresAt ||
            session.Status == GameSessionStatus.Expired)
        {
            return new SessionOperationResult<SubmitAnswerResponse>(
                SessionOperationOutcome.SessionExpired);
        }

        if (receivedAt < session.StartedAt)
        {
            return new SessionOperationResult<SubmitAnswerResponse>(
                SessionOperationOutcome.SessionNotStarted);
        }

        var acceptedAnswers = await _dbContext.SessionAnswers
            .Where(answer => answer.SessionId == sessionId)
            .OrderBy(answer => answer.Position)
            .Select(answer => new AcceptedAnswerResponse(
                answer.AnswerId,
                answer.Answer.DisplayName,
                answer.Position,
                answer.AcceptedElapsedTimeMs))
            .ToListAsync(cancellationToken);

        if (session.Status != GameSessionStatus.Active)
        {
            var closedResponse = CreateSubmissionResponse(
                "closed",
                session,
                acceptedAnswers,
                now);

            await transaction.CommitAsync(cancellationToken);

            return new SessionOperationResult<SubmitAnswerResponse>(
                SessionOperationOutcome.Success,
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

            var elapsedMs = CalculateElapsedTimeMs(
                session.StartedAt,
                receivedAt,
                session.NormalCompletionMs);

            var previousElapsedMs =
                acceptedAnswers.LastOrDefault()?.AcceptedElapsedTimeMs ?? 0L;

            elapsedMs = Math.Max(
                elapsedMs,
                previousElapsedMs);

            var sessionAnswer = new SessionAnswer
            {
                SessionId = session.Id,
                ChallengeId = session.ChallengeId,
                AnswerId = matchedAnswer.Id,
                Position = position,
                AcceptedElapsedTimeMs = elapsedMs
            };

            _dbContext.SessionAnswers.Add(sessionAnswer);

            acceptedAnswers.Add(new AcceptedAnswerResponse(
                matchedAnswer.Id,
                matchedAnswer.DisplayName,
                position,
                elapsedMs));

            var hadNormalCompletion =
                session.NormalCompletionMs.HasValue;

            var hadHardCompletion =
                session.HardCompletionMs.HasValue;

            RecordCompletionMilestones(
                session,
                acceptedAnswers.Count,
                elapsedMs);

            await _dbContext.SaveChangesAsync(cancellationToken);

            if (!hadNormalCompletion &&
                session.NormalCompletionMs.HasValue)
            {
                await _statisticsAggregationService.RecordCompletionAsync(
                    session,
                    StatisticsRules.NormalTargetCount,
                    cancellationToken);
            }

            if (!hadHardCompletion &&
                session.HardCompletionMs.HasValue)
            {
                await _statisticsAggregationService.RecordCompletionAsync(
                    session,
                    StatisticsRules.HardTargetCount,
                    cancellationToken);
            }

            if (session.Status == GameSessionStatus.Completed)
            {
                await _statisticsAggregationService.RecordFinalizedSessionAsync(
                    session,
                    cancellationToken);
            }
        }

        var response = CreateSubmissionResponse(
            submissionStatus,
            session,
            acceptedAnswers,
            _timeProvider.GetUtcNow());

        await transaction.CommitAsync(cancellationToken);

        return new SessionOperationResult<SubmitAnswerResponse>(
            SessionOperationOutcome.Success,
            response);
    }

    public Task<SessionOperationResult<GameSessionResponse>> GetSessionAsync(
        Guid sessionId,
        CancellationToken cancellationToken)
    {
        return ReadSessionSnapshotAsync(
            sessionId,
            cancellationToken);
    }

    public async Task<SessionOperationResult<GameSessionResponse>> GiveUpAsync(
        Guid sessionId,
        CancellationToken cancellationToken)
    {
        var receivedAt = _timeProvider.GetUtcNow();

        await using var transaction =
            await _dbContext.Database.BeginTransactionAsync(
                IsolationLevel.ReadCommitted,
                cancellationToken);

        var session = await GetSessionForUpdateAsync(
            sessionId,
            cancellationToken);

        if (session is null)
        {
            return new SessionOperationResult<GameSessionResponse>(
                SessionOperationOutcome.SessionNotFound);
        }

        var now = _timeProvider.GetUtcNow();

        if (now >= session.ExpiresAt ||
            session.Status == GameSessionStatus.Expired)
        {
            return new SessionOperationResult<GameSessionResponse>(
                SessionOperationOutcome.SessionExpired);
        }

        if (receivedAt < session.StartedAt)
        {
            return new SessionOperationResult<GameSessionResponse>(
                SessionOperationOutcome.SessionNotStarted);
        }

        if (session.Status == GameSessionStatus.Active)
        {
            var elapsedMs = CalculateElapsedTimeMs(
                session.StartedAt,
                now,
                session.NormalCompletionMs);

            session.Status = GameSessionStatus.GaveUp;

            session.FinishedAt =
                session.StartedAt.AddMilliseconds(elapsedMs);

            await _dbContext.SaveChangesAsync(cancellationToken);

            await _statisticsAggregationService.RecordUnfinishedAsync(
                session,
                cancellationToken);

            await _statisticsAggregationService.RecordFinalizedSessionAsync(
                session,
                cancellationToken);
        }

        var result = await ReadSessionSnapshotAsync(
            sessionId,
            cancellationToken,
            now);

        await transaction.CommitAsync(cancellationToken);

        return result;
    }

    private async Task<SessionOperationResult<GameSessionResponse>> ReadSessionSnapshotAsync(
        Guid sessionId,
        CancellationToken cancellationToken,
        DateTimeOffset? observedAt = null)
    {
        var session = await _dbContext.GameSessions
            .AsSingleQuery()
            .Where(session => session.Id == sessionId)
            .Select(session => new
            {
                session.DailyChallenge.Number,
                session.DailyChallenge.ScheduledDate,
                session.DailyChallenge.Challenge.Prompt,
                session.Status,
                session.TargetCount,
                session.StartedAt,
                session.ExpiresAt,
                session.FinishedAt,
                session.NormalCompletionMs,
                session.HardCompletionMs,

                AcceptedAnswers = session.AcceptedAnswers
                    .OrderBy(answer => answer.Position)
                    .Select(answer => new AcceptedAnswerResponse(
                        answer.AnswerId,
                        answer.Answer.DisplayName,
                        answer.Position,
                        answer.AcceptedElapsedTimeMs))
                    .ToList()
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (session is null)
        {
            return new SessionOperationResult<GameSessionResponse>(
                SessionOperationOutcome.SessionNotFound);
        }

        var now = observedAt ?? _timeProvider.GetUtcNow();

        if (now >= session.ExpiresAt ||
            session.Status == GameSessionStatus.Expired)
        {
            return new SessionOperationResult<GameSessionResponse>(
                SessionOperationOutcome.SessionExpired);
        }

        var elapsedTimeMs = GetSessionElapsedTimeMs(
            session.Status,
            session.StartedAt,
            session.FinishedAt,
            session.NormalCompletionMs,
            session.HardCompletionMs,
            now);

        var response = new GameSessionResponse(
            SessionKey: GameSessionCredential.GetSessionKey(sessionId),
            ChallengeNumber: session.Number,
            ScheduledDate: session.ScheduledDate,
            Prompt: session.Prompt,
            SessionStatus: GetSessionStatusName(session.Status),
            TargetCount: session.TargetCount,
            StartedAt: session.StartedAt,
            ExpiresAt: session.ExpiresAt,
            AcceptedAnswers: session.AcceptedAnswers.AsReadOnly(),
            ElapsedTimeMs: elapsedTimeMs,
            NormalCompletionTimeMs: session.NormalCompletionMs,
            HardCompletionTimeMs: session.HardCompletionMs,
            FinishedAt: session.FinishedAt);

        return new SessionOperationResult<GameSessionResponse>(
            SessionOperationOutcome.Success,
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

    private static string GetSessionStatusName(
        GameSessionStatus status)
    {
        return status switch
        {
            GameSessionStatus.Active => "active",
            GameSessionStatus.Completed => "completed",
            GameSessionStatus.GaveUp => "gave-up",
            GameSessionStatus.Expired => "expired",
            _ => throw new InvalidOperationException(
                "Unknown game session status.")
        };
    }

    private static void RecordCompletionMilestones(
        GameSession session,
        int correctCount,
        long elapsedMs)
    {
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

    private static long GetSessionElapsedTimeMs(
        GameSessionStatus status,
        DateTimeOffset startedAt,
        DateTimeOffset? finishedAt,
        long? normalCompletionMs,
        long? hardCompletionMs,
        DateTimeOffset now)
    {
        if (status == GameSessionStatus.Completed)
        {
            return hardCompletionMs
                ?? normalCompletionMs
                ?? throw new InvalidOperationException(
                    "A completed session must have a completion time.");
        }

        return CalculateElapsedTimeMs(
            startedAt,
            finishedAt ?? now,
            normalCompletionMs);
    }

    private static long CalculateElapsedTimeMs(
        DateTimeOffset startedAt,
        DateTimeOffset endAt,
        long? normalCompletionMs)
    {
        var elapsedMs = Math.Max(
            0L,
            (long)(endAt - startedAt).TotalMilliseconds);

        if (normalCompletionMs.HasValue)
        {
            elapsedMs = Math.Max(
                elapsedMs,
                normalCompletionMs.Value);
        }

        return elapsedMs;
    }

    private static SubmitAnswerResponse CreateSubmissionResponse(
        string submissionStatus,
        GameSession session,
        List<AcceptedAnswerResponse> acceptedAnswers,
        DateTimeOffset now)
    {
        var elapsedTimeMs = GetSessionElapsedTimeMs(
            session.Status,
            session.StartedAt,
            session.FinishedAt,
            session.NormalCompletionMs,
            session.HardCompletionMs,
            now);

        return new SubmitAnswerResponse(
            Status: submissionStatus,
            SessionStatus: GetSessionStatusName(session.Status),
            TargetCount: session.TargetCount,
            AcceptedAnswers: acceptedAnswers.AsReadOnly(),
            ElapsedTimeMs: elapsedTimeMs,
            NormalCompletionTimeMs: session.NormalCompletionMs,
            HardCompletionTimeMs: session.HardCompletionMs,
            FinishedAt: session.FinishedAt);
    }
}