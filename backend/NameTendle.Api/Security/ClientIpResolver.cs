using System.Net;

namespace NameTendle.Api.Security;

public static class ClientIpResolver
{
    public static string GetPartitionKey(
        HttpContext context,
        bool trustRenderClientIp)
    {
        var ipAddress =
            context.Connection.RemoteIpAddress;

        if (trustRenderClientIp &&
            context.Request.Headers.TryGetValue(
                "CF-Connecting-IP",
                out var forwardedIp) &&
            forwardedIp.Count == 1 &&
            IPAddress.TryParse(
                forwardedIp[0],
                out var clientIp))
        {
            ipAddress = clientIp;
        }

        if (ipAddress?.IsIPv4MappedToIPv6 == true)
        {
            ipAddress = ipAddress.MapToIPv4();
        }

        return ipAddress?.ToString() ?? "unknown";
    }
}