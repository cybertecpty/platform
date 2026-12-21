using Microsoft.AspNetCore.Builder;

namespace DotnetApiUtils;

public static class ApiErrorsApplicationBuilderExtensions
{
    /// <summary>
    /// Adds the exception handler and status-code pages that write every error as problem details
    /// (ADR 0024). Call it before anything that can fail, and after <see cref="ApiErrorsServiceCollectionExtensions.AddApiErrors"/>.
    /// </summary>
    public static IApplicationBuilder UseApiErrors(this IApplicationBuilder app)
    {
        ArgumentNullException.ThrowIfNull(app);

        app.UseExceptionHandler();
        app.UseStatusCodePages();

        return app;
    }
}
