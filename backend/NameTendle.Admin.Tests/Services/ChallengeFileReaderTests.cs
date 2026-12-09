using System.Text.Json;
using NameTendle.Admin.Services;
using NameTendle.Admin.Tests.Fixtures;
using Xunit;

namespace NameTendle.Admin.Tests.Services;

public class ChallengeFileReaderTests
{
    [Fact]
    public void Deserialize_ValidJson_ReturnsChallengeFile()
    {
        var json = """
            {
              "schemaVersion": 1,
              "key": "musical-instruments",
              "prompt": "Musical Instruments",
              "answers": [
                {
                  "name": "Piano",
                  "aliases": ["Pianoforte"]
                }
              ]
            }
            """;

        var file = ChallengeFileReader.Deserialize(json);

        Assert.NotNull(file);

        Assert.Equal(1, file.SchemaVersion);
        Assert.Equal("musical-instruments", file.Key);
        Assert.Equal("Musical Instruments", file.Prompt);

        Assert.NotNull(file.Answers);

        var answer = Assert.Single(file.Answers);

        Assert.NotNull(answer);
        Assert.Equal("Piano", answer.Name);

        Assert.NotNull(answer.Aliases);

        Assert.Equal(
            "Pianoforte",
            Assert.Single(answer.Aliases));
    }

    [Fact]
    public void Deserialize_NullJson_ReturnsNull()
    {
        var file = ChallengeFileReader.Deserialize("null");

        Assert.Null(file);
    }

    [Theory]
    [InlineData("")]
    [InlineData("{")]
    [InlineData("[]")]
    [InlineData("{}")]
    [InlineData("""
        {
          "schemaVersion": "1",
          "key": "test",
          "prompt": "Test",
          "answers": []
        }
        """)]
    [InlineData("""
        {
          "schemaVersion": 1,
          "key": "test",
          "prompt": "Test"
        }
        """)]
    [InlineData("""
        {
          "schemaVersion": 1,
          "key": "test",
          "prompt": "Test",
          "answers": {}
        }
        """)]
    [InlineData("""
        {
          "schemaVersion": 1,
          "key": "test",
          "prompt": "Test",
          "answers": [],
          "unexpected": true
        }
        """)]
    [InlineData("""
        {
          "schemaVersion": 1,
          "key": "test",
          "key": "another-key",
          "prompt": "Test",
          "answers": []
        }
        """)]
    [InlineData("""
        {
          "schemaVersion": 1,
          "key": "test",
          "prompt": "Test",
          "answers": [
            {
              "name": "Piano"
            }
          ]
        }
        """)]
    [InlineData("""
        {
          "schemaVersion": 1,
          "key": "test",
          "prompt": "Test",
          "answers": [
            {
              "name": "Piano",
              "aliases": [],
              "unexpected": true
            }
          ]
        }
        """)]
    [InlineData("""
        {
          "schemaVersion": 1,
          "key": "test",
          "prompt": "Test",
          "answers": [
            {
              "name": "Piano",
              "name": "Guitar",
              "aliases": []
            }
          ]
        }
        """)]
    public void Deserialize_InvalidJson_ThrowsJsonException(
        string json)
    {
        Assert.ThrowsAny<JsonException>(() =>
            ChallengeFileReader.Deserialize(json));
    }

    [Fact]
    public void Deserialize_ValidChallenge_PassesValidation()
    {
        var original = ChallengeFileFactory.Create();

        var json = JsonSerializer.Serialize(
            original,
            new JsonSerializerOptions
            {
                PropertyNamingPolicy =
                    JsonNamingPolicy.CamelCase
            });

        var file = ChallengeFileReader.Deserialize(json);

        Assert.NotNull(file);

        var result = ChallengeFileValidator.Validate(file);

        Assert.True(result.IsValid);
        Assert.Empty(result.Errors);
        Assert.Empty(result.Warnings);
    }
}