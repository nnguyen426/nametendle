using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace NameTendle.Api.Security;

public static class RateLimitingExtensions
{
    public static IServiceCollection AddGameRateLimiting(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var settings = configuration.GetSection("RateLimiting");

        return services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode =
                StatusCodes.Status429TooManyRequests;

            options.OnRejected = async (context, cancellationToken) =>
            {
                var response = context.HttpContext.Response;

                if (context.Lease.TryGetMetadata(
                    MetadataName.RetryAfter,
                    out var retryAfter))
                {
                    response.Headers.RetryAfter =
                        Math.Max(
                            1L,
                            (long)Math.Ceiling(
                                retryAfter.TotalSeconds))
                        .ToString(CultureInfo.InvariantCulture);
                }

                response.Headers.CacheControl = "no-store";

                await Results.Problem(
                    statusCode:
                        StatusCodes.Status429TooManyRequests,
                    title: "Too many requests",
                    detail:
                        "Please wait a moment before trying again."
                ).ExecuteAsync(context.HttpContext);
            };

            AddPolicy(
                options,
                RateLimitPolicies.DailyChallenge,
                settings.GetValue("DailyChallenge", 60));

            AddPolicy(
                options,
                RateLimitPolicies.StartGame,
                settings.GetValue("StartGame", 10));

            AddPolicy(
                options,
                RateLimitPolicies.SubmitAnswer,
                settings.GetValue("SubmitAnswer", 180));

            AddPolicy(
                options,
                RateLimitPolicies.RecoverSession,
                settings.GetValue("RecoverSession", 60));

            AddPolicy(
                options,
                RateLimitPolicies.GiveUp,
                settings.GetValue("GiveUp", 20));

            AddPolicy(
                options,
                RateLimitPolicies.Statistics,
                settings.GetValue("Statistics", 30));
        });
    }

    private static void AddPolicy(
        RateLimiterOptions options,
        string policyName,
        int permitLimit)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(
            permitLimit);

        options.AddPolicy(policyName, context =>
        {
            var ipAddress =
                context.Connection.RemoteIpAddress;

            if (ipAddress?.IsIPv4MappedToIPv6 == true)
            {
                ipAddress = ipAddress.MapToIPv4();
            }

            var partitionKey =
                ipAddress?.ToString() ?? "unknown";

            return RateLimitPartition.GetFixedWindowLimiter(
                partitionKey,
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = permitLimit,
                    Window = TimeSpan.FromMinutes(1),
                    QueueLimit = 0,
                    AutoReplenishment = true
                });
        });
    }
}