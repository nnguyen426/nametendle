using System.Net;
using System.Net.Http.Json;
using System.Text;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Net.Http.Headers;
using NameTendle.Api;
using NameTendle.Api.Dtos;
using NameTendle.Api.Dtos.GameSessions;
using NameTendle.Api.Dtos.Statistics;
using NameTendle.Api.Entities;
using NameTendle.Api.Models.Answers;
using NameTendle.Api.Security;
using NameTendle.IntegrationTests.Fixtures;
using Xunit;

namespace NameTendle.IntegrationTests.Http;

public class ApiHttpTests :
    IClassFixture<PostgreSqlFixture>,
    IAsyncLifetime
{
    private readonly PostgreSqlFixture _fixture;

    private readonly ManualTimeProvider _clock =
        new(new DateTimeOffset(
            2026, 12, 9, 12, 0, 0,
            TimeSpan.Zero));

    private ApiWebApplicationFactory _factory = null!;
    private HttpClient _client = null!;

    public ApiHttpTests(PostgreSqlFixture fixture)
    {
        _fixture = fixture;
    }

    public async Task InitializeAsync()
    {
        await _fixture.ResetAsync();

        await SeedChallengeAsync();

        _factory = new ApiWebApplicationFactory(
            _fixture.ConnectionString,
            _clock);

        _client = CreateTrustedClient(_factory);
    }

    public async Task DisposeAsync()
    {
        _client.Dispose();

        await _factory.DisposeAsync();
    }

    // Basic HTTP and gameplay flow

    [Fact]
    public async Task GetToday_ValidTimeZone_ReturnsChallenge()
    {
        using var response = await _client.GetAsync(
            "/api/challenges/today?timeZone=UTC");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        AssertSecurityHeaders(response);

        var challenge = await response.Content
            .ReadFromJsonAsync<ChallengeMetadataResponse>();

        Assert.NotNull(challenge);
        Assert.Equal(1, challenge.Number);

        Assert.Equal(
            new DateOnly(2026, 12, 9),
            challenge.ScheduledDate);
    }

    [Fact]
    public async Task StartGame_ValidRequest_CreatesSession()
    {
        using var response = await _client.PostAsJsonAsync(
            "/api/sessions?timeZone=UTC",
            new
            {
                challengeNumber = 1,
                targetCount = 10
            });

        Assert.Equal(
            HttpStatusCode.Created,
            response.StatusCode);

        AssertSecurityHeaders(response);

        var session = await response.Content
            .ReadFromJsonAsync<StartGameResponse>();

        Assert.NotNull(session);
        Assert.Equal(1, session.ChallengeNumber);
        Assert.Equal("Test Challenge", session.Prompt);
        Assert.Equal(10, session.TargetCount);
        Assert.Equal(0L, session.ElapsedTimeMs);

        Assert.False(
            string.IsNullOrWhiteSpace(session.SessionKey));

        await using var dbContext =
            _fixture.CreateDbContext();

        var storedSession = Assert.Single(
            await dbContext.GameSessions.ToListAsync());

        Assert.Equal(
            session.StartedAt,
            storedSession.StartedAt);

        Assert.Equal(
            session.ExpiresAt,
            storedSession.ExpiresAt);
    }

    [Fact]
    public async Task Gameplay_ValidRequests_UpdatesAndRecoversSession()
    {
        var (session, cookie) = await StartSessionAsync();

        _clock.Advance(TimeSpan.FromSeconds(3));

        using var submission = await SendSessionRequestAsync(
            HttpMethod.Post,
            "/api/sessions/answers",
            cookie,
            session.SessionKey,
            new
            {
                answer = "Answer 01"
            });

        Assert.Equal(
            HttpStatusCode.OK,
            submission.StatusCode);

        var progress = await submission.Content
            .ReadFromJsonAsync<SubmitAnswerResponse>();

        Assert.NotNull(progress);
        Assert.Equal("correct", progress.Status);
        Assert.Equal("active", progress.SessionStatus);
        Assert.Equal(1, progress.CorrectCount);
        Assert.Equal(3000L, progress.ElapsedTimeMs);

        // Recover the session using only the cookie.
        using var recovery = await SendSessionRequestAsync(
            HttpMethod.Get,
            "/api/sessions/current",
            cookie);

        Assert.Equal(
            HttpStatusCode.OK,
            recovery.StatusCode);

        var recovered = await recovery.Content
            .ReadFromJsonAsync<GameSessionResponse>();

        Assert.NotNull(recovered);

        Assert.Equal(
            session.SessionKey,
            recovered.SessionKey);

        Assert.Equal(1, recovered.CorrectCount);

        var acceptedAnswer = Assert.Single(
            recovered.AcceptedAnswers);

        Assert.Equal("Answer 01", acceptedAnswer.Name);

        // Statistics must not be available during gameplay.
        using var prematureStatistics =
            await SendSessionRequestAsync(
                HttpMethod.Get,
                "/api/sessions/statistics",
                cookie,
                session.SessionKey);

        Assert.Equal(
            HttpStatusCode.Conflict,
            prematureStatistics.StatusCode);

        // Finalize the session by giving up.
        using var giveUp = await SendSessionRequestAsync(
            HttpMethod.Post,
            "/api/sessions/give-up",
            cookie,
            session.SessionKey);

        Assert.Equal(HttpStatusCode.OK, giveUp.StatusCode);

        var finalized = await giveUp.Content
            .ReadFromJsonAsync<GameSessionResponse>();

        Assert.NotNull(finalized);
        Assert.Equal("gave-up", finalized.SessionStatus);
        Assert.Equal(1, finalized.CorrectCount);

        // Statistics should now be available.
        using var statistics = await SendSessionRequestAsync(
            HttpMethod.Get,
            "/api/sessions/statistics",
            cookie,
            session.SessionKey);

        Assert.Equal(
            HttpStatusCode.OK,
            statistics.StatusCode);

        var result = await statistics.Content
            .ReadFromJsonAsync<SessionStatisticsResponse>();

        Assert.NotNull(result);
        Assert.Equal(1L, result.Normal.UnfinishedCount);
        Assert.Equal(0L, result.Normal.CompletedCount);

        var popularity = Assert.Single(
            result.AnswerPopularity);

        Assert.Equal("Answer 01", popularity.Name);
        Assert.Equal(1L, popularity.OverallCount);
        Assert.Equal(100m, popularity.OverallPopularityPercent);
    }

    // Session authentication and lifecycle

    [Theory]
    [InlineData(false, true, false)]
    [InlineData(true, false, false)]
    [InlineData(true, true, true)]
    public async Task SubmitAnswer_InvalidCredentials_ReturnsUnauthorized(
        bool includeCookie,
        bool includeSessionKey,
        bool useIncorrectKey)
    {
        var (session, cookie) = await StartSessionAsync();

        var suppliedCookie = includeCookie
            ? cookie
            : null;

        var suppliedKey = includeSessionKey
            ? useIncorrectKey
                ? "invalid-session-key"
                : session.SessionKey
            : null;

        using var response = await SendSessionRequestAsync(
            HttpMethod.Post,
            "/api/sessions/answers",
            suppliedCookie,
            suppliedKey,
            new
            {
                answer = "Answer 01"
            });

        Assert.Equal(
            HttpStatusCode.Unauthorized,
            response.StatusCode);

        AssertSecurityHeaders(response);

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Empty(
            await dbContext.SessionAnswers.ToListAsync());
    }

    [Fact]
    public async Task StartGame_ExistingSession_ReturnsConflict()
    {
        var (_, cookie) = await StartSessionAsync();

        using var response = await SendSessionRequestAsync(
            HttpMethod.Post,
            "/api/sessions?timeZone=UTC",
            cookie: cookie,
            body: new
            {
                challengeNumber = 1,
                targetCount = 10
            });

        Assert.Equal(
            HttpStatusCode.Conflict,
            response.StatusCode);

        AssertSecurityHeaders(response);

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Single(
            await dbContext.GameSessions.ToListAsync());
    }

    [Fact]
    public async Task ExpiredSession_RejectsGameplayAndRecovery()
    {
        var (session, cookie) = await StartSessionAsync();

        _clock.Advance(TimeSpan.FromHours(24));

        using var submission = await SendSessionRequestAsync(
            HttpMethod.Post,
            "/api/sessions/answers",
            cookie,
            session.SessionKey,
            new
            {
                answer = "Answer 01"
            });

        Assert.Equal(
            HttpStatusCode.Gone,
            submission.StatusCode);

        using var recovery = await SendSessionRequestAsync(
            HttpMethod.Get,
            "/api/sessions/current",
            cookie);

        Assert.Equal(
            HttpStatusCode.Gone,
            recovery.StatusCode);

        using var giveUp = await SendSessionRequestAsync(
            HttpMethod.Post,
            "/api/sessions/give-up",
            cookie,
            session.SessionKey);

        Assert.Equal(
            HttpStatusCode.Gone,
            giveUp.StatusCode);

        using var statistics = await SendSessionRequestAsync(
            HttpMethod.Get,
            "/api/sessions/statistics",
            cookie,
            session.SessionKey);

        Assert.Equal(
            HttpStatusCode.Gone,
            statistics.StatusCode);

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Empty(
            await dbContext.SessionAnswers.ToListAsync());
    }

    // Origin and request validation

    [Theory]
    [InlineData(null)]
    [InlineData("https://untrusted.test")]
    public async Task StartGame_UntrustedOrigin_ReturnsForbidden(
        string? origin)
    {
        _client.DefaultRequestHeaders.Remove("Origin");

        if (origin is not null)
        {
            _client.DefaultRequestHeaders.Add(
                "Origin",
                origin);
        }

        using var response = await _client.PostAsJsonAsync(
            "/api/sessions?timeZone=UTC",
            new
            {
                challengeNumber = 1,
                targetCount = 10
            });

        Assert.Equal(
            HttpStatusCode.Forbidden,
            response.StatusCode);

        AssertSecurityHeaders(response);

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Empty(
            await dbContext.GameSessions.ToListAsync());
    }

    [Theory]
    [InlineData("""
        {"challengeNumber":-1,"targetCount":10}
        """)]
    [InlineData("""
        {"challengeNumber":1,"targetCount":100}
        """)]
    [InlineData("""
        {"challengeNumber":1}
        """)]
    [InlineData("""
        {"challengeNumber":
        """)]
    public async Task StartGame_InvalidBody_ReturnsBadRequest(
        string body)
    {
        using var content = new StringContent(
            body,
            Encoding.UTF8,
            "application/json");

        using var response = await _client.PostAsync(
            "/api/sessions?timeZone=UTC",
            content);

        Assert.Equal(
            HttpStatusCode.BadRequest,
            response.StatusCode);

        AssertSecurityHeaders(response);

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Empty(
            await dbContext.GameSessions.ToListAsync());
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public async Task SubmitAnswer_EmptyAnswer_ReturnsBadRequest(
        string? answer)
    {
        var (session, cookie) = await StartSessionAsync();

        using var response = await SendSessionRequestAsync(
            HttpMethod.Post,
            "/api/sessions/answers",
            cookie,
            session.SessionKey,
            new
            {
                answer
            });

        Assert.Equal(
            HttpStatusCode.BadRequest,
            response.StatusCode);

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Empty(
            await dbContext.SessionAnswers.ToListAsync());
    }

    [Fact]
    public async Task SubmitAnswer_ExceedsMaximumLength_ReturnsBadRequest()
    {
        var (session, cookie) = await StartSessionAsync();

        using var response = await SendSessionRequestAsync(
            HttpMethod.Post,
            "/api/sessions/answers",
            cookie,
            session.SessionKey,
            new
            {
                answer = new string(
                    'a',
                    AnswerRules.MaxAnswerLength + 1)
            });

        Assert.Equal(
            HttpStatusCode.BadRequest,
            response.StatusCode);

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Empty(
            await dbContext.SessionAnswers.ToListAsync());
    }

    [Fact]
    public async Task GetToday_InvalidTimeZone_ReturnsBadRequest()
    {
        using var response = await _client.GetAsync(
            "/api/challenges/today?timeZone=InvalidTimeZone");

        Assert.Equal(
            HttpStatusCode.BadRequest,
            response.StatusCode);
    }

    [Theory]
    [InlineData("/api/sessions?timeZone=UTC")]
    [InlineData("/api/sessions/answers")]
    public async Task OversizedRequest_ReturnsPayloadTooLarge(
        string path)
    {
        var body =
            "{\"padding\":\"" +
            new string(
                'a',
                (int)RequestLimits.MaxRequestBodyBytes + 1) +
            "\"}";

        using var content = new StringContent(
            body,
            Encoding.UTF8,
            "application/json");

        using var response = await _client.PostAsync(
            path,
            content);

        Assert.Equal(
            HttpStatusCode.RequestEntityTooLarge,
            response.StatusCode);

        AssertSecurityHeaders(response);

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Empty(
            await dbContext.GameSessions.ToListAsync());

        Assert.Empty(
            await dbContext.SessionAnswers.ToListAsync());
    }

    // Cookie security and rate limiting

    [Fact]
    public async Task StartGame_SetsSecureSessionCookie()
    {
        using var response = await _client.PostAsJsonAsync(
            "/api/sessions?timeZone=UTC",
            new
            {
                challengeNumber = 1,
                targetCount = 10
            });

        Assert.Equal(
            HttpStatusCode.Created,
            response.StatusCode);

        var session = await response.Content
            .ReadFromJsonAsync<StartGameResponse>();

        Assert.NotNull(session);

        var rawCookie = Assert.Single(
            response.Headers.GetValues("Set-Cookie"));

        var cookie = SetCookieHeaderValue.Parse(rawCookie);

        Assert.Equal(
            GameSessionCredential.CookieName,
            cookie.Name.Value);

        Assert.True(cookie.HttpOnly);
        Assert.True(cookie.Secure);

        Assert.Equal(
            Microsoft.Net.Http.Headers.SameSiteMode.Strict,
            cookie.SameSite);

        Assert.Equal("/", cookie.Path.Value);
        Assert.False(cookie.Domain.HasValue);

        Assert.Equal<DateTimeOffset?>(
            session.ExpiresAt,
            cookie.Expires);

        Assert.Equal<DateTimeOffset?>(
            session.StartedAt.AddHours(24),
            cookie.Expires);

        Assert.True(
            response.Headers.CacheControl?.NoStore == true);
    }

    [Theory]
    [InlineData(
        "DailyChallenge",
        "GET",
        "/api/challenges/today?timeZone=UTC",
        HttpStatusCode.OK)]
    [InlineData(
        "StartGame",
        "POST",
        "/api/sessions?timeZone=UTC",
        HttpStatusCode.Created)]
    [InlineData(
        "SubmitAnswer",
        "POST",
        "/api/sessions/answers",
        HttpStatusCode.Unauthorized)]
    [InlineData(
        "RecoverSession",
        "GET",
        "/api/sessions/current",
        HttpStatusCode.Unauthorized)]
    [InlineData(
        "GiveUp",
        "POST",
        "/api/sessions/give-up",
        HttpStatusCode.Unauthorized)]
    [InlineData(
        "Statistics",
        "GET",
        "/api/sessions/statistics",
        HttpStatusCode.Unauthorized)]
    public async Task Endpoint_ExceedsRateLimit_ReturnsTooManyRequests(
        string policy,
        string method,
        string path,
        HttpStatusCode expectedStatus)
    {
        await using var factory =
            CreateRateLimitedFactory(policy);

        using var client = CreateTrustedClient(factory);

        async Task<HttpResponseMessage> SendRequestAsync()
        {
            using var request = new HttpRequestMessage(
                new HttpMethod(method),
                path);

            if (policy == "StartGame")
            {
                request.Content = JsonContent.Create(
                    new
                    {
                        challengeNumber = 1,
                        targetCount = 10
                    });
            }
            else if (policy == "SubmitAnswer")
            {
                request.Content = JsonContent.Create(
                    new
                    {
                        answer = "Answer 01"
                    });
            }

            return await client.SendAsync(request);
        }

        // The first two requests are permitted.
        for (var index = 0; index < 2; index++)
        {
            using var response =
                await SendRequestAsync();

            Assert.Equal(
                expectedStatus,
                response.StatusCode);
        }

        // The third request exceeds the allowance.
        using var rejected = await SendRequestAsync();

        Assert.Equal(
            HttpStatusCode.TooManyRequests,
            rejected.StatusCode);

        AssertSecurityHeaders(rejected);

        Assert.True(
            rejected.Headers.CacheControl?.NoStore == true);

        var retryAfter =
            rejected.Headers.RetryAfter?.Delta;

        Assert.NotNull(retryAfter);

        Assert.InRange(
            retryAfter.Value.TotalSeconds,
            1d,
            60d);

        var problem = await rejected.Content
            .ReadFromJsonAsync<ProblemDetails>();

        Assert.NotNull(problem);
        Assert.Equal(429, problem.Status);
        Assert.Equal("Too many requests", problem.Title);

        // Exhausting one policy must not exhaust another.
        var independentPath =
            policy == "DailyChallenge"
                ? "/api/sessions/current"
                : "/api/challenges/today?timeZone=UTC";

        var independentStatus =
            policy == "DailyChallenge"
                ? HttpStatusCode.Unauthorized
                : HttpStatusCode.OK;

        using var independentResponse =
            await client.GetAsync(independentPath);

        Assert.Equal(
            independentStatus,
            independentResponse.StatusCode);

        // Rejected requests must not create extra sessions.
        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Equal(
            policy == "StartGame" ? 2 : 0,
            await dbContext.GameSessions.CountAsync());

        Assert.Empty(
            await dbContext.SessionAnswers.ToListAsync());
    }

    [Fact]
    public async Task SubmitAnswer_RateLimitedSession_PreservesProgress()
    {
        var (session, cookie) = await StartSessionAsync();

        await using var factory =
            CreateRateLimitedFactory("SubmitAnswer");

        using var client = CreateTrustedClient(factory);

        client.DefaultRequestHeaders.Add(
            "Cookie",
            cookie);

        client.DefaultRequestHeaders.Add(
            GameSessionCredential.SessionKeyHeader,
            session.SessionKey);

        // Accept two correct answers.
        for (var index = 1; index <= 2; index++)
        {
            using var response =
                await client.PostAsJsonAsync(
                    "/api/sessions/answers",
                    new
                    {
                        answer = $"Answer {index:D2}"
                    });

            Assert.Equal(
                HttpStatusCode.OK,
                response.StatusCode);

            var progress = await response.Content
                .ReadFromJsonAsync<SubmitAnswerResponse>();

            Assert.NotNull(progress);
            Assert.Equal("correct", progress.Status);
            Assert.Equal(index, progress.CorrectCount);
        }

        // Reject the third answer.
        using var rejected =
            await client.PostAsJsonAsync(
                "/api/sessions/answers",
                new
                {
                    answer = "Answer 03"
                });

        Assert.Equal(
            HttpStatusCode.TooManyRequests,
            rejected.StatusCode);

        // Session recovery remains available.
        using var recovery = await client.GetAsync(
            "/api/sessions/current");

        Assert.Equal(
            HttpStatusCode.OK,
            recovery.StatusCode);

        var recovered = await recovery.Content
            .ReadFromJsonAsync<GameSessionResponse>();

        Assert.NotNull(recovered);
        Assert.Equal("active", recovered.SessionStatus);
        Assert.Equal(2, recovered.CorrectCount);

        Assert.Equal(
            new[] { "Answer 01", "Answer 02" },
            recovered.AcceptedAnswers.Select(
                answer => answer.Name));

        await using var dbContext =
            _fixture.CreateDbContext();

        Assert.Equal(
            2,
            await dbContext.SessionAnswers.CountAsync());
    }

    [Fact]
    public async Task Health_ApplicationRunning_ReturnsHealthy()
    {
        using var response = await _client.GetAsync(
            "/health");

        Assert.Equal(
            HttpStatusCode.OK,
            response.StatusCode);

        var content = await response.Content
            .ReadAsStringAsync();

        Assert.Equal("Healthy", content);

        AssertSecurityHeaders(response);
    }

    // Test helpers

    private async Task<(
        StartGameResponse Session,
        string Cookie)> StartSessionAsync(
            int targetCount = 10,
            bool waitForStart = true)
    {
        using var response = await _client.PostAsJsonAsync(
            "/api/sessions?timeZone=UTC",
            new
            {
                challengeNumber = 1,
                targetCount
            });

        Assert.Equal(
            HttpStatusCode.Created,
            response.StatusCode);

        var session = await response.Content
            .ReadFromJsonAsync<StartGameResponse>();

        Assert.NotNull(session);

        var setCookie = Assert.Single(
            response.Headers.GetValues("Set-Cookie"));

        var cookie = setCookie.Split(';', 2)[0];

        Assert.StartsWith(
            $"{GameSessionCredential.CookieName}=",
            cookie);

        if (waitForStart)
        {
            _clock.SetUtcNow(session.StartedAt);
        }

        return (session, cookie);
    }

    private async Task<HttpResponseMessage>
        SendSessionRequestAsync(
            HttpMethod method,
            string path,
            string? cookie = null,
            string? sessionKey = null,
            object? body = null)
    {
        using var request = new HttpRequestMessage(
            method,
            path);

        if (cookie is not null)
        {
            request.Headers.Add("Cookie", cookie);
        }

        if (sessionKey is not null)
        {
            request.Headers.Add(
                GameSessionCredential.SessionKeyHeader,
                sessionKey);
        }

        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }

        return await _client.SendAsync(request);
    }

    private static void AssertSecurityHeaders(
        HttpResponseMessage response)
    {
        var expectedHeaders =
            new Dictionary<string, string>
            {
                ["X-Content-Type-Options"] = "nosniff",
                ["X-Frame-Options"] = "DENY",
                ["Referrer-Policy"] =
                    "strict-origin-when-cross-origin",
                ["Permissions-Policy"] =
                    "camera=(), microphone=(), geolocation=()"
            };

        foreach (var (name, expectedValue) in expectedHeaders)
        {
            Assert.True(
                response.Headers.TryGetValues(
                    name,
                    out var values),
                $"Missing security header: {name}");

            Assert.Equal(
                expectedValue,
                Assert.Single(values!));
        }
    }

    private WebApplicationFactory<ApiAssemblyMarker>
        CreateRateLimitedFactory(string policy)
    {
        return _factory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureAppConfiguration(
                (_, configuration) =>
                {
                    configuration.AddInMemoryCollection(
                        new Dictionary<string, string?>
                        {
                            [$"RateLimiting:{policy}"] = "2"
                        });
                });
        });
    }

    private static HttpClient CreateTrustedClient(
        WebApplicationFactory<ApiAssemblyMarker> factory)
    {
        var client = factory.CreateClient(
            new WebApplicationFactoryClientOptions
            {
                BaseAddress = new Uri(
                    ApiWebApplicationFactory.TrustedOrigin),

                AllowAutoRedirect = false,
                HandleCookies = false
            });

        client.DefaultRequestHeaders.Add(
            "Origin",
            ApiWebApplicationFactory.TrustedOrigin);

        return client;
    }

    private async Task SeedChallengeAsync()
    {
        await using var dbContext =
            _fixture.CreateDbContext();

        var challenge = new Challenge
        {
            Prompt = "Test Challenge",
            ImportKey = "test-challenge"
        };

        dbContext.Challenges.Add(challenge);

        await dbContext.SaveChangesAsync();

        var answers = Enumerable.Range(1, 21)
            .Select(index => new Answer
            {
                ChallengeId = challenge.Id,
                DisplayName = $"Answer {index:D2}"
            })
            .ToArray();

        dbContext.Answers.AddRange(answers);

        await dbContext.SaveChangesAsync();

        dbContext.AnswerNames.AddRange(
            answers.Select(answer => new AnswerName
            {
                ChallengeId = challenge.Id,
                AnswerId = answer.Id,
                NormalizedName =
                    answer.DisplayName.ToLowerInvariant()
            }));

        dbContext.DailyChallenges.Add(
            new DailyChallenge
            {
                ChallengeId = challenge.Id,
                Number = 1,
                ScheduledDate = new DateOnly(2026, 12, 9)
            });

        await dbContext.SaveChangesAsync();
    }
}
