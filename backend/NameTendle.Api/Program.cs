using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Data;
using NameTendle.Api.Services;
using NameTendle.Api.BackgroundServices;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddMemoryCache();

// Configure trusted origins for gameplay mutations.
var allowedOrigins = builder.Configuration
    .GetSection("Security:AllowedOrigins")
    .Get<string[]>() ?? [];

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

// Register background services.
builder.Services.AddHostedService<SessionCleanupWorker>();

// Configure database access.
var connectionString =
    builder.Configuration.GetConnectionString("NameTendle")
    ?? throw new InvalidOperationException(
        "Connection string 'NameTendle' was not configured.");

builder.Services.AddDbContext<NameTendleDbContext>(options =>
    options.UseNpgsql(connectionString));

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

app.UseRouting();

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

app.Run();