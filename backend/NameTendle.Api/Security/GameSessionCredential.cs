using System.Security.Cryptography;

namespace NameTendle.Api.Security;

public static class GameSessionCredential
{
    public const string CookieName =
        "__Host-nametendle-session";

    public const string SessionKeyHeader =
        "X-Game-Session";

    public static string GetSessionKey(Guid sessionId)
    {
        var hash = SHA256.HashData(
            sessionId.ToByteArray());

        return Convert.ToHexString(hash)
            .ToLowerInvariant();
    }
}