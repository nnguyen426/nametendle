namespace NameTendle.Api.Security;

public static class SecurityHeadersExtensions
{
    private const string ContentSecurityPolicy =
        "default-src 'self'; " +
        "script-src 'self'; " +
        "style-src 'self'; " +
        "img-src 'self' data:; " +
        "font-src 'self'; " +
        "connect-src 'self'; " +
        "object-src 'none'; " +
        "frame-ancestors 'none'; " +
        "base-uri 'none'; " +
        "form-action 'self'";

    public static IApplicationBuilder UseSecurityHeaders(
        this IApplicationBuilder app)
    {
        return app.Use(async (context, next) =>
        {
            context.Response.OnStarting(() =>
            {
                context.Response.Headers["X-Content-Type-Options"] =
                    "nosniff";

                context.Response.Headers["X-Frame-Options"] =
                    "DENY";

                context.Response.Headers["Referrer-Policy"] =
                    "strict-origin-when-cross-origin";

                context.Response.Headers["Permissions-Policy"] =
                    "camera=(), microphone=(), geolocation=()";

                context.Response.Headers["Content-Security-Policy"] =
                    ContentSecurityPolicy;

                return Task.CompletedTask;
            });

            await next(context);
        });
    }
}