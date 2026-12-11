using System.Net;
using Microsoft.AspNetCore.Http;
using NameTendle.Api.Security;
using Xunit;

namespace NameTendle.Api.Tests.Security;

public class ClientIpResolverTests
{
    private static DefaultHttpContext CreateContext()
    {
        var context = new DefaultHttpContext();

        context.Connection.RemoteIpAddress =
            IPAddress.Parse("10.0.0.1");

        return context;
    }

    [Fact]
    public void UsesConnectionIpWhenTrustIsDisabled()
    {
        var context = CreateContext();

        context.Request.Headers["CF-Connecting-IP"] =
            "203.0.113.10";

        var result = ClientIpResolver.GetPartitionKey(
            context,
            trustRenderClientIp: false);

        Assert.Equal("10.0.0.1", result);
    }

    [Theory]
    [InlineData("203.0.113.10")]
    [InlineData("2001:db8::1")]
    public void UsesValidTrustedClientIp(string address)
    {
        var context = CreateContext();

        context.Request.Headers["CF-Connecting-IP"] =
            address;

        var result = ClientIpResolver.GetPartitionKey(
            context,
            trustRenderClientIp: true);

        Assert.Equal(address, result);
    }

    [Fact]
    public void FallsBackWhenHeaderIsMissing()
    {
        var context = CreateContext();

        var result = ClientIpResolver.GetPartitionKey(
            context,
            trustRenderClientIp: true);

        Assert.Equal("10.0.0.1", result);
    }

    [Theory]
    [InlineData("")]
    [InlineData("invalid-ip")]
    [InlineData("203.0.113.10, 203.0.113.20")]
    public void FallsBackWhenHeaderIsInvalid(string address)
    {
        var context = CreateContext();

        context.Request.Headers["CF-Connecting-IP"] =
            address;

        var result = ClientIpResolver.GetPartitionKey(
            context,
            trustRenderClientIp: true);

        Assert.Equal("10.0.0.1", result);
    }

    [Fact]
    public void RejectsMultipleHeaderValues()
    {
        var context = CreateContext();

        context.Request.Headers["CF-Connecting-IP"] =
            new[]
            {
                "203.0.113.10",
                "203.0.113.20"
            };

        var result = ClientIpResolver.GetPartitionKey(
            context,
            trustRenderClientIp: true);

        Assert.Equal("10.0.0.1", result);
    }

    [Fact]
    public void IgnoresXForwardedFor()
    {
        var context = CreateContext();

        context.Request.Headers["X-Forwarded-For"] =
            "203.0.113.10";

        var result = ClientIpResolver.GetPartitionKey(
            context,
            trustRenderClientIp: true);

        Assert.Equal("10.0.0.1", result);
    }

    [Fact]
    public void NormalizesMappedIpv4Address()
    {
        var context = CreateContext();

        context.Request.Headers["CF-Connecting-IP"] =
            "::ffff:203.0.113.10";

        var result = ClientIpResolver.GetPartitionKey(
            context,
            trustRenderClientIp: true);

        Assert.Equal("203.0.113.10", result);
    }

    [Fact]
    public void ReturnsUnknownWhenNoIpIsAvailable()
    {
        var context = new DefaultHttpContext();

        var result = ClientIpResolver.GetPartitionKey(
            context,
            trustRenderClientIp: true);

        Assert.Equal("unknown", result);
    }
}