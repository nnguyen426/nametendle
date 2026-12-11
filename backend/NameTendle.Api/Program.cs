using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Data;
using NameTendle.Api.Services;
using NameTendle.Api.BackgroundServices;
using NameTendle.Api.Security;

var builder = WebApplication.CreateBuilder(args);

// Limit incoming request bodies.
builder.WebHost.ConfigureKestrel(options =>
{
    options.Limits.MaxRequestBodySize =
        RequestLimits.MaxRequestBodyBytes;
});

// Add services to the container.
builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddMemoryCache();
builder.Services.AddProblemDetails();
builder.Services.AddHealthChecks();
builder.Services.AddGameRateLimiting(
    builder.Configuration);

// Register application services.
builder.Services.AddSingleton<TimeProvider>(TimeProvider.System);

builder.Services.AddScoped<ChallengeService>();
builder.Services.AddScoped<DailyChallengeScheduler>();
builder.Services.AddScoped<AnswerCatalogService>();
builder.Services.AddSingleton<AnswerValidationService>();
builder.Services.AddScoped<GameSessionService>();
builder.Services.AddScoped<StatisticsAggregationService>();
builder.Services.AddScoped<StatisticsQueryService>();
builder.Services.AddScoped<SessionCleanupService>();

// Configure database access.
builder.Services.AddDbContext<NameTendleDbContext>(
    (services, options) =>
    {
        var configuration =
            services.GetRequiredService<IConfiguration>();

        var connectionString =
            configuration.GetConnectionString("NameTendle")
            ?? throw new InvalidOperationException(
                "Connection string 'NameTendle' was not configured.");

        options.UseNpgsql(connectionString);
    });

var app = builder.Build();

if (string.IsNullOrWhiteSpace(
    app.Configuration.GetConnectionString("NameTendle")))
{
    throw new InvalidOperationException(
        "Connection string 'NameTendle' was not configured.");
}

// Configure trusted origins for gameplay mutations.
var allowedOrigins = app.Configuration
    .GetSection("Security:AllowedOrigins")
    .Get<string[]>() ?? [];

app.UseSecurityHeaders();

app.UseExceptionHandler(new ExceptionHandlerOptions
{
    StatusCodeSelector = exception =>
        exception is BadHttpRequestException badRequest
            ? badRequest.StatusCode
            : StatusCodes.Status500InternalServerError
});

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

// Render handles public HTTPS redirection.
var behindRenderProxy = app.Configuration
    .GetValue<bool>("Hosting:BehindRenderProxy");

if (!behindRenderProxy)
{
    app.UseHttpsRedirection();
}

// Serve the compiled frontend in production.
if (app.Environment.IsProduction())
{
    app.UseDefaultFiles();
    app.UseStaticFiles();
}

app.UseRouting();

app.UseRateLimiter();

// Reject oversized request bodies before model binding.
app.Use(async (context, next) =>
{
    if (
        context.Request.ContentLength >
        RequestLimits.MaxRequestBodyBytes)
    {
        await Results.Problem(
            statusCode: StatusCodes.Status413PayloadTooLarge,
            title: "Request body too large",
            detail: "The request exceeds the permitted size."
        ).ExecuteAsync(context);

        return;
    }

    await next(context);
});

// Protect state-changing game session requests.
app.Use(async (context, next) =>
{
    var request = context.Request;

    if (HttpMethods.IsPost(request.Method) &&
        request.Path.StartsWithSegments("/api/sessions"))
    {
        var origin = request.Headers.Origin;

        if (origin.Count != 1 ||
            !allowedOrigins.Contains(
                origin[0]!,
                StringComparer.Ordinal))
        {
            await Results.Problem(
                statusCode: StatusCodes.Status403Forbidden,
                title: "Untrusted request origin",
                detail: "The request origin is not allowed."
            ).ExecuteAsync(context);

            return;
        }
    }

    await next(context);
});

app.UseAuthorization();

app.MapControllers();

app.MapHealthChecks("/health");

app.Run();