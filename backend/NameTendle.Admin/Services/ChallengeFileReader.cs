using System.Text.Json;
using System.Text.Json.Serialization;
using NameTendle.Admin.Models;

namespace NameTendle.Admin.Services;

public static class ChallengeFileReader
{
    private static readonly JsonSerializerOptions Options =
        new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,

            UnmappedMemberHandling =
                JsonUnmappedMemberHandling.Disallow,

            AllowDuplicateProperties = false
        };

    public static ChallengeFile? Deserialize(string json)
    {
        return JsonSerializer.Deserialize<ChallengeFile>(
            json,
            Options);
    }
}