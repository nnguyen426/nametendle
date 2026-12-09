using NameTendle.Api.Models.Answers;
using NameTendle.Api.Services;
using Xunit;

namespace NameTendle.Api.Tests.Services;

public class AnswerValidationServiceTests
{
    private readonly AnswerValidationService _service = new();

    private static readonly IReadOnlyList<AnswerDefinition>
        ValidAnswers = new AnswerDefinition[]
        {
            new(1, "Piano",
                new[] { "piano" }),

            new(2, "Guitar",
                new[] { "guitar", "guitars" }),

            new(3, "French Horn",
                new[] { "french horn", "horn" }),

            new(4, "Cello",
                new[] { "cello", "violoncello" }),

            new(5, "Violin",
                new[] { "violin" })
        };

    private static readonly IReadOnlySet<int>
        NoAcceptedAnswers = new HashSet<int>();

    [Theory]
    [InlineData("Piano", 1)]
    [InlineData("PIANO", 1)]
    [InlineData("French Horn", 3)]
    [InlineData("horn", 3)]
    [InlineData("violoncello", 4)]
    [InlineData("guitarr", 2)]
    [InlineData("guitra", 2)]
    [InlineData("guitxr", 2)]
    [InlineData("violoncell", 4)]
    public void Validate_ValidInput_ReturnsCorrectAnswer(
        string input,
        int expectedAnswerId)
    {
        // Act
        var result = _service.Validate(
            input,
            ValidAnswers,
            NoAcceptedAnswers);

        // Assert
        Assert.Equal(
            AnswerValidationStatus.Correct,
            result.Status);

        Assert.NotNull(result.Answer);
        Assert.Equal(expectedAnswerId, result.Answer.Id);
    }

    [Theory]
    [InlineData("")]
    [InlineData(" \t ")]
    [InlineData("pian")]
    [InlineData("pianos")]
    [InlineData("guitr")]
    [InlineData("guitxx")]
    [InlineData("Trumpet")]
    public void Validate_InvalidInput_ReturnsIncorrect(
        string input)
    {
        // Act
        var result = _service.Validate(
            input,
            ValidAnswers,
            NoAcceptedAnswers);

        // Assert
        Assert.Equal(
            AnswerValidationStatus.Incorrect,
            result.Status);

        Assert.Null(result.Answer);
    }

    [Theory]
    [InlineData("Cello")]
    [InlineData("violoncello")]
    [InlineData("violoncell")]
    public void Validate_PreviouslyAcceptedAnswer_ReturnsDuplicate(
        string input)
    {
        // Arrange
        var acceptedAnswerIds = new HashSet<int> { 4 };

        // Act
        var result = _service.Validate(
            input,
            ValidAnswers,
            acceptedAnswerIds);

        // Assert
        Assert.Equal(
            AnswerValidationStatus.Duplicate,
            result.Status);

        Assert.Null(result.Answer);
    }

    [Fact]
    public void Validate_AmbiguousExactMatch_ReturnsIncorrect()
    {
        // Arrange
        var answers = new AnswerDefinition[]
        {
            new(1, "Answer One",
                new[] { "answer one", "shared" }),

            new(2, "Answer Two",
                new[] { "answer two", "shared" })
        };

        // Act
        var result = _service.Validate(
            "shared",
            answers,
            NoAcceptedAnswers);

        // Assert
        Assert.Equal(
            AnswerValidationStatus.Incorrect,
            result.Status);

        Assert.Null(result.Answer);
    }

    [Fact]
    public void Validate_AmbiguousFuzzyMatch_ReturnsIncorrect()
    {
        // Arrange
        var answers = new AnswerDefinition[]
        {
            new(1, "Planet", new[] { "planet" }),
            new(2, "Planer", new[] { "planer" })
        };

        // Act
        var result = _service.Validate(
            "planed",
            answers,
            NoAcceptedAnswers);

        // Assert
        Assert.Equal(
            AnswerValidationStatus.Incorrect,
            result.Status);

        Assert.Null(result.Answer);
    }

    [Fact]
    public void Validate_ExactMatch_TakesPriorityOverFuzzyMatch()
    {
        // Arrange
        var answers = new AnswerDefinition[]
        {
            new(1, "Planet", new[] { "planet" }),
            new(2, "Planer", new[] { "planer" })
        };

        // Act
        var result = _service.Validate(
            "planet",
            answers,
            NoAcceptedAnswers);

        // Assert
        Assert.Equal(
            AnswerValidationStatus.Correct,
            result.Status);

        Assert.NotNull(result.Answer);
        Assert.Equal(1, result.Answer.Id);
    }

    [Fact]
    public void Validate_EmptyCatalog_ReturnsIncorrect()
    {
        // Act
        var result = _service.Validate(
            "piano",
            Array.Empty<AnswerDefinition>(),
            NoAcceptedAnswers);

        // Assert
        Assert.Equal(
            AnswerValidationStatus.Incorrect,
            result.Status);
    }

    [Fact]
    public void Validate_MaximumLengthInput_ReturnsCorrect()
    {
        // Arrange
        var input = new string('a', 200);

        var answers = new AnswerDefinition[]
        {
            new(1, input, new[] { input })
        };

        // Act
        var result = _service.Validate(
            input,
            answers,
            NoAcceptedAnswers);

        // Assert
        Assert.Equal(
            AnswerValidationStatus.Correct,
            result.Status);
    }

    [Fact]
    public void Validate_ExcessiveInputLength_ReturnsIncorrect()
    {
        // Arrange
        var validName = new string('a', 200);
        var input = new string('a', 201);

        var answers = new AnswerDefinition[]
        {
            new(1, validName, new[] { validName })
        };

        // Act
        var result = _service.Validate(
            input,
            answers,
            NoAcceptedAnswers);

        // Assert
        Assert.Equal(
            AnswerValidationStatus.Incorrect,
            result.Status);
    }

    [Fact]
    public void Validate_ExcessiveNormalizedLength_ReturnsIncorrect()
    {
        // Arrange
        var validName = new string('s', 200);

        // 101 characters become 201 after normalization.
        var input = new string('ß', 100) + "s";

        var answers = new AnswerDefinition[]
        {
            new(1, validName, new[] { validName })
        };

        // Act
        var result = _service.Validate(
            input,
            answers,
            NoAcceptedAnswers);

        // Assert
        Assert.Equal(
            AnswerValidationStatus.Incorrect,
            result.Status);
    }

    [Fact]
    public void Validate_MalformedUnicode_ReturnsIncorrect()
    {
        // Arrange
        var input = "\uD800";

        // Act
        var result = _service.Validate(
            input,
            ValidAnswers,
            NoAcceptedAnswers);

        // Assert
        Assert.Equal(
            AnswerValidationStatus.Incorrect,
            result.Status);
    }
}