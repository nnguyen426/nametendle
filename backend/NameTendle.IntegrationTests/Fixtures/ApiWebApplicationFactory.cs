using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using NameTendle.Api;
using NameTendle.Api.BackgroundServices;

namespace NameTendle.IntegrationTests.Fixtures;

public sealed class ApiWebApplicationFactory
    : WebApplicationFactory<ApiAssemblyMarker>
{
    public const string TrustedOrigin =
        "https://nametendle.test";

    private readonly string _connectionString;
    private readonly TimeProvider _timeProvider;

    public ApiWebApplicationFactory(
        string connectionString,
        TimeProvider timeProvider)
    {
        _connectionString = connectionString;
        _timeProvider = timeProvider;
    }

    protected override void ConfigureWebHost(
        IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        builder.ConfigureAppConfiguration(
            (_, configuration) =>
            {
                configuration.AddInMemoryCollection(
                    new Dictionary<string, string?>
                    {
                        ["ConnectionStrings:NameTendle"] =
                            _connectionString,

                        ["Security:AllowedOrigins:0"] =
                            TrustedOrigin
                    });
            });

        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<TimeProvider>();

            services.AddSingleton<TimeProvider>(
                _timeProvider);

            var cleanupWorker = services
                .Where(descriptor =>
                    descriptor.ServiceType ==
                        typeof(IHostedService) &&
                    descriptor.ImplementationType ==
                        typeof(SessionCleanupWorker))
                .ToArray();

            foreach (var descriptor in cleanupWorker)
            {
                services.Remove(descriptor);
            }
        });
    }
}