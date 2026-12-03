using Microsoft.EntityFrameworkCore;
using NameTendle.Api.Data;
using NameTendle.Api.Services;
using NameTendle.Api.BackgroundServices;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddMemoryCache();

// Configure cross-origin requests.
const string CorsPolicyName = "Frontend";

var allowedOrigins = builder.Configuration
    .GetSection("Cors:AllowedOrigins")
    .Get<string[]>() ?? [];

builder.Services.AddCors(options =>
{
    options.AddPolicy(CorsPolicyName, policy =>
    {
        policy.WithOrigins(allowedOrigins)
            .WithMethods("GET", "POST")
            .WithHeaders(
                "Accept",
                "Content-Type",
                "Authorization");
    });
});

// Register application services.
builder.Services.AddSingleton<TimeProvider>(TimeProvider.System);

builder.Services.AddScoped<ChallengeService>();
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

app.UseCors(CorsPolicyName);

app.UseAuthorization();

app.MapControllers();

app.Run();