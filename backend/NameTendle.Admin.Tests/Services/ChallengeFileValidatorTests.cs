using NameTendle.Admin.Models;
using NameTendle.Admin.Services;
using NameTendle.Admin.Tests.Fixtures;
using Xunit;

namespace NameTendle.Admin.Tests.Services;

public class ChallengeFileValidatorTests
{
    [Theory]
    [InlineData(20, true)]
    [InlineData(39, true)]
    [InlineData(40, false)]
    [InlineData(100, false)]
    public void Validate_ValidCatalog_ReturnsExpectedWarnings(
        int answerCount,
        bool expectsWarning)
    {
        var file = ChallengeFileFactory.Create(
            answerCount: answerCount);

        var result = ChallengeFileValidator.Validate(file);

        Assert.True(result.IsValid);
        Assert.Empty(result.Errors);
        Assert.NotNull(result.Challenge);
        Assert.Equal(
            answerCount,
            result.Challenge.Answers.Count);

        if (expectsWarning)
        {
            Assert.Contains(
                result.Warnings,
                warning => warning.Contains("fewer than 40"));
        }
        else
        {
            Assert.Empty(result.Warnings);
        }
    }

    [Fact]
    public void Validate_ValidFile_NormalizesNames()
    {
        var file = ChallengeFileFactory.Create(
            prompt: "  Musical Instruments  ");

        file.Answers![0] =
            ChallengeFileFactory.CreateAnswer(
                "  Beyoncé  ",
                "BEY",
                "Queen B");

        var result = ChallengeFileValidator.Validate(file);

        Assert.True(result.IsValid);
        Assert.NotNull(result.Challenge);

        Assert.Equal(
            "Musical Instruments",
            result.Challenge.Prompt);

        Assert.Equal(
            "test-challenge",
            result.Challenge.ImportKey);

        var answer = result.Challenge.Answers[0];

        Assert.Equal("Beyoncé", answer.DisplayName);

        Assert.Equal(
            new[] { "bey", "beyonce", "queen b" },
            answer.NormalizedNames);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(2)]
    [InlineData(-1)]
    public void Validate_UnsupportedSchema_ReturnsError(
        int schemaVersion)
    {
        var file = ChallengeFileFactory.Create(
            schemaVersion: schemaVersion);

        var result = ChallengeFileValidator.Validate(file);

        AssertInvalid(result, "Unsupported schema version");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("Test-Challenge")]
    [InlineData("test challenge")]
    [InlineData("test_challenge")]
    [InlineData("test--challenge")]
    [InlineData("-test")]
    [InlineData("test-")]
    public void Validate_InvalidKey_ReturnsError(
        string? key)
    {
        var file = ChallengeFileFactory.Create(key: key);

        var result = ChallengeFileValidator.Validate(file);

        AssertInvalid(result, "Challenge key");
    }

    [Theory]
    [InlineData("musical-instruments")]
    [InlineData("challenge-123")]
    [InlineData("123")]
    public void Validate_ValidKey_ReturnsValid(
        string key)
    {
        var file = ChallengeFileFactory.Create(key: key);

        var result = ChallengeFileValidator.Validate(file);

        Assert.True(result.IsValid);
    }

    [Theory]
    [InlineData(100, true)]
    [InlineData(101, false)]
    public void Validate_KeyLength_ReturnsExpectedResult(
        int length,
        bool expected)
    {
        var file = ChallengeFileFactory.Create(
            key: new string('a', length));

        var result = ChallengeFileValidator.Validate(file);

        Assert.Equal(expected, result.IsValid);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("Invalid\nPrompt")]
    [InlineData("Invalid\0Prompt")]
    public void Validate_InvalidPrompt_ReturnsError(
        string? prompt)
    {
        var file = ChallengeFileFactory.Create(
            prompt: prompt);

        var result = ChallengeFileValidator.Validate(file);

        AssertInvalid(result, "Prompt must contain");
    }

    [Theory]
    [InlineData(500, true)]
    [InlineData(501, false)]
    public void Validate_PromptLength_ReturnsExpectedResult(
        int length,
        bool expected)
    {
        var file = ChallengeFileFactory.Create(
            prompt: new string('a', length));

        var result = ChallengeFileValidator.Validate(file);

        Assert.Equal(expected, result.IsValid);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(10)]
    [InlineData(19)]
    public void Validate_InsufficientAnswers_ReturnsError(
        int answerCount)
    {
        var file = ChallengeFileFactory.Create(
            answerCount: answerCount);

        var result = ChallengeFileValidator.Validate(file);

        AssertInvalid(result, "at least 20");
    }

    [Fact]
    public void Validate_NullAnswers_ReturnsError()
    {
        var file = new ChallengeFile
        {
            SchemaVersion = 1,
            Key = "test-challenge",
            Prompt = "Test Challenge",
            Answers = null
        };

        var result = ChallengeFileValidator.Validate(file);

        AssertInvalid(result, "Answers must be an array");
    }

    [Fact]
    public void Validate_NullAnswer_ReturnsError()
    {
        var file = ChallengeFileFactory.Create();

        file.Answers![0] = null;

        var result = ChallengeFileValidator.Validate(file);

        AssertInvalid(result, "cannot be null");
    }

    [Fact]
    public void Validate_NullAliases_ReturnsError()
    {
        var file = ChallengeFileFactory.Create();

        file.Answers![0] = new ChallengeAnswerFile
        {
            Name = "Piano",
            Aliases = null
        };

        var result = ChallengeFileValidator.Validate(file);

        AssertInvalid(result, "aliases must be an array");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("Invalid\nName")]
    [InlineData("Invalid\0Name")]
    [InlineData("'")]
    public void Validate_InvalidCanonicalName_ReturnsError(
        string? name)
    {
        var file = ChallengeFileFactory.Create();

        file.Answers![0] =
            ChallengeFileFactory.CreateAnswer(name);

        var result = ChallengeFileValidator.Validate(file);

        Assert.False(result.IsValid);
        Assert.NotEmpty(result.Errors);
        Assert.Null(result.Challenge);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("Invalid\nAlias")]
    [InlineData("Invalid\0Alias")]
    [InlineData("'")]
    public void Validate_InvalidAlias_ReturnsError(
        string? alias)
    {
        var file = ChallengeFileFactory.Create();

        file.Answers![0] =
            ChallengeFileFactory.CreateAnswer(
                "Piano",
                alias);

        var result = ChallengeFileValidator.Validate(file);

        Assert.False(result.IsValid);
        Assert.NotEmpty(result.Errors);
        Assert.Null(result.Challenge);
    }

    [Theory]
    [InlineData(200, true)]
    [InlineData(201, false)]
    public void Validate_CanonicalNameLength_ReturnsExpectedResult(
        int length,
        bool expected)
    {
        var file = ChallengeFileFactory.Create();

        file.Answers![0] =
            ChallengeFileFactory.CreateAnswer(
                new string('a', length));

        var result = ChallengeFileValidator.Validate(file);

        Assert.Equal(expected, result.IsValid);
    }

    [Theory]
    [InlineData(200, true)]
    [InlineData(201, false)]
    public void Validate_AliasLength_ReturnsExpectedResult(
        int length,
        bool expected)
    {
        var file = ChallengeFileFactory.Create();

        file.Answers![0] =
            ChallengeFileFactory.CreateAnswer(
                "Piano",
                new string('a', length));

        var result = ChallengeFileValidator.Validate(file);

        Assert.Equal(expected, result.IsValid);
    }

    [Fact]
    public void Validate_ExcessiveNormalizedLength_ReturnsError()
    {
        var file = ChallengeFileFactory.Create();

        file.Answers![0] =
            ChallengeFileFactory.CreateAnswer(
                new string('ß', 100) + "s");

        var result = ChallengeFileValidator.Validate(file);

        AssertInvalid(result, "normalized name");
    }

    [Fact]
    public void Validate_MalformedUnicode_ReturnsError()
    {
        var file = ChallengeFileFactory.Create();

        file.Answers![0] =
            ChallengeFileFactory.CreateAnswer("\uD800");

        var result = ChallengeFileValidator.Validate(file);

        AssertInvalid(result, "invalid Unicode");
    }

    [Fact]
    public void Validate_DuplicateCanonicalNames_ReturnsError()
    {
        var file = ChallengeFileFactory.Create();

        file.Answers![0] =
            ChallengeFileFactory.CreateAnswer("Beyoncé");

        file.Answers[1] =
            ChallengeFileFactory.CreateAnswer("BEYONCE");

        var result = ChallengeFileValidator.Validate(file);

        AssertInvalid(result, "Conflicting normalized name");
    }

    [Fact]
    public void Validate_AliasConflictsWithCanonicalName_ReturnsError()
    {
        var file = ChallengeFileFactory.Create();

        file.Answers![0] =
            ChallengeFileFactory.CreateAnswer("Piano");

        file.Answers[1] =
            ChallengeFileFactory.CreateAnswer(
                "Keyboard",
                "piano");

        var result = ChallengeFileValidator.Validate(file);

        AssertInvalid(result, "Conflicting normalized name");
    }

    [Fact]
    public void Validate_SharedAlias_ReturnsError()
    {
        var file = ChallengeFileFactory.Create();

        file.Answers![0] =
            ChallengeFileFactory.CreateAnswer(
                "Answer One",
                "Shared Alias");

        file.Answers[1] =
            ChallengeFileFactory.CreateAnswer(
                "Answer Two",
                "shared alias");

        var result = ChallengeFileValidator.Validate(file);

        AssertInvalid(result, "Conflicting normalized name");
    }

    [Fact]
    public void Validate_RedundantAliases_DeduplicatesAndWarns()
    {
        var file = ChallengeFileFactory.Create();

        file.Answers![0] =
            ChallengeFileFactory.CreateAnswer(
                "Piano",
                "PIANO",
                "piano",
                "Pianoforte",
                "PIANOFORTE");

        var result = ChallengeFileValidator.Validate(file);

        Assert.True(result.IsValid);
        Assert.Empty(result.Errors);
        Assert.NotNull(result.Challenge);

        Assert.Equal(
            new[] { "piano", "pianoforte" },
            result.Challenge.Answers[0].NormalizedNames);

        Assert.Equal(3, result.Warnings.Count);

        Assert.All(
            result.Warnings,
            warning => Assert.Contains(
                "redundant name",
                warning));
    }

    private static void AssertInvalid(
        ChallengeValidationResult result,
        string expectedError)
    {
        Assert.False(result.IsValid);
        Assert.Null(result.Challenge);

        Assert.Contains(
            result.Errors,
            error => error.Contains(
                expectedError,
                StringComparison.Ordinal));
    }
}