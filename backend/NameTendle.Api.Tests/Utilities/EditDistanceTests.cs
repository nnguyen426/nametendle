using NameTendle.Api.Utilities;
using Xunit;

namespace NameTendle.Api.Tests.Utilities;

public class EditDistanceTests
{
    [Theory]
    [InlineData("", "", 0)]
    [InlineData("", "abc", 3)]
    [InlineData("abc", "", 3)]
    [InlineData("guitar", "guitar", 0)]
    [InlineData("guitar", "guitarr", 1)]
    [InlineData("guitar", "guiar", 1)]
    [InlineData("guitar", "guiter", 1)]
    [InlineData("guitar", "guitra", 1)]
    [InlineData("kitten", "sitting", 3)]
    public void Calculate_ReturnsExpectedDistance(
        string source,
        string target,
        int expected)
    {
        // Act
        var actual = EditDistance.Calculate(
            source,
            target);

        // Assert
        Assert.Equal(expected, actual);
    }
}