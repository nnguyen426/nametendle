using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using NameTendle.Admin.Models;
using NameTendle.Admin.Services;
using NameTendle.Api.Data;
using Npgsql;

if (
    args.Length != 2 ||
    args[0] is not ("validate" or "import"))
{
    Console.WriteLine("NameTendle Administration");
    Console.WriteLine();
    Console.WriteLine("Usage:");
    Console.WriteLine("  validate <challenge-file>");
    Console.WriteLine("  import <challenge-file>");

    return 2;
}

var command = args[0];
var filePath = args[1];

try
{
    var json = await File.ReadAllTextAsync(filePath);

    var jsonOptions = new JsonSerializerOptions
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,

        UnmappedMemberHandling =
            JsonUnmappedMemberHandling.Disallow,

        AllowDuplicateProperties = false
    };

    var file = JsonSerializer.Deserialize<ChallengeFile>(
        json,
        jsonOptions);

    if (file is null)
    {
        Console.Error.WriteLine(
            "The challenge file cannot be null.");

        return 1;
    }

    var validation =
        ChallengeFileValidator.Validate(file);

    foreach (var warning in validation.Warnings)
    {
        Console.WriteLine($"WARNING: {warning}");
    }

    foreach (var error in validation.Errors)
    {
        Console.Error.WriteLine($"ERROR: {error}");
    }

    if (
        !validation.IsValid ||
        validation.Challenge is null)
    {
        Console.Error.WriteLine(
            "Validation failed. Nothing was imported.");

        return 1;
    }

    var challenge = validation.Challenge;

    var nameCount = challenge.Answers.Sum(
        answer => answer.NormalizedNames.Count);

    Console.WriteLine();
    Console.WriteLine("Validation successful.");
    Console.WriteLine($"Key: {challenge.ImportKey}");
    Console.WriteLine($"Prompt: {challenge.Prompt}");
    Console.WriteLine(
        $"Canonical answers: {challenge.Answers.Count}");
    Console.WriteLine($"Normalized names: {nameCount}");
    Console.WriteLine(
        $"Aliases: {nameCount - challenge.Answers.Count}");

    if (command == "validate")
    {
        return 0;
    }

    // Reuse the API project's development user secrets.
    var configuration = new ConfigurationBuilder()
        .AddUserSecrets(
            typeof(NameTendleDbContext).Assembly,
            optional: true)
        .AddEnvironmentVariables()
        .Build();

    var connectionString =
        configuration.GetConnectionString("NameTendle");

    if (string.IsNullOrWhiteSpace(connectionString))
    {
        Console.Error.WriteLine(
            "Connection string 'NameTendle' was not configured.");

        return 1;
    }

    var connectionInfo =
        new NpgsqlConnectionStringBuilder(connectionString);

    Console.WriteLine();
    Console.WriteLine(
        $"Database: {connectionInfo.Database}");
    Console.WriteLine(
        $"Host: {connectionInfo.Host}:{connectionInfo.Port}");

    var options =
        new DbContextOptionsBuilder<NameTendleDbContext>()
            .UseNpgsql(connectionString)
            .Options;

    await using var dbContext =
        new NameTendleDbContext(options);

    var importer = new ChallengeImporter(dbContext);

    var result = await importer.ImportAsync(challenge);

    Console.WriteLine();

    if (result.AlreadyExists)
    {
        Console.WriteLine(
            "Identical challenge already exists. Import skipped.");
    }
    else
    {
        Console.WriteLine("Challenge imported successfully.");
    }

    Console.WriteLine(
        $"Challenge ID: {result.ChallengeId}");

    return 0;
}
catch (JsonException exception)
{
    Console.Error.WriteLine(
        $"Invalid challenge JSON: {exception.Message}");

    return 1;
}
catch (IOException exception)
{
    Console.Error.WriteLine(
        $"Unable to read challenge file: {exception.Message}");

    return 1;
}
catch (UnauthorizedAccessException)
{
    Console.Error.WriteLine(
        "Access to the challenge file was denied.");

    return 1;
}
catch (DbUpdateException exception)
    when (
        exception.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation,
            ConstraintName: "ux_challenges_import_key"
        })
{
    Console.Error.WriteLine(
        "The import key was inserted concurrently. " +
        "Run the import command again to compare the content.");

    return 1;
}
catch (DbUpdateException)
{
    Console.Error.WriteLine(
        "Database insertion failed. " +
        "No partial challenge should have been committed.");

    return 1;
}
catch (NpgsqlException)
{
    Console.Error.WriteLine(
        "A PostgreSQL operation failed. " +
        "Check the database connection and database logs. " +
        "If the commit outcome is uncertain, rerun the import.");

    return 1;
}
catch (InvalidOperationException exception)
{
    Console.Error.WriteLine(exception.Message);

    return 1;
}
catch (ArgumentException)
{
    Console.Error.WriteLine(
        "An invalid file path or database configuration was supplied.");

    return 1;
}