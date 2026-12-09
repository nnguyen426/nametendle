using NameTendle.Api.Utilities;
using Xunit;

namespace NameTendle.Api.Tests.Utilities;

public class AnswerNormalizerTests
{
    [Theory]
    [InlineData("PIANO", "piano")]
    [InlineData("  Piano  ", "piano")]
    [InlineData("French   Horn", "french horn")]
    [InlineData("French\t\nHorn", "french horn")]
    [InlineData("Beyoncé", "beyonce")]
    [InlineData("Beyonce\u0301", "beyonce")]
    [InlineData("McDonald's", "mcdonalds")]
    [InlineData("McDonald’s", "mcdonalds")]
    [InlineData("Łódź", "lodz")]
    [InlineData("Straße", "strasse")]
    [InlineData("Æther", "aether")]
    [InlineData("ＰＩＡＮＯ", "piano")]
    [InlineData("H₂O", "h2o")]
    [InlineData("عَرَبِيّ", "عَرَبِيّ")]
    [InlineData("A&W", "a&w")]
    [InlineData("X-Ray", "x-ray")]
    [InlineData("   ", "")]
    public void Normalize_ReturnsExpectedValue(
        string input,
        string expected)
    {
        // Act
        var actual = AnswerNormalizer.Normalize(input);

        // Assert
        Assert.Equal(expected, actual);
    }
}