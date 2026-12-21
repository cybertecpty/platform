using System.Diagnostics;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace DotnetApiUtils;

public static class ApiErrorsServiceCollectionExtensions
{
    /// <summary>
    /// Registers the services that make every error response a problem details document (ADR 0024).
    /// Pair it with <see cref="ApiErrorsApplicationBuilderExtensions.UseApiErrors"/>.
    /// </summary>
    public static IServiceCollection AddApiErrors(this IServiceCollection services)
    {
        ArgumentNullException.ThrowIfNull(services);

        services.AddProblemDetails(options => options.CustomizeProblemDetails = CustomizeProblemDetails);

        // A bad request throws in every environment, so the exception handler below answers it and
        // Development matches Production.
        services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = true);
        services.Configure<ExceptionHandlerOptions>(options => options.StatusCodeSelector = SelectStatusCode);

        return services;
    }

    internal static void CustomizeProblemDetails(ProblemDetailsContext context)
    {
        var httpContext = context.HttpContext;

        context.ProblemDetails.Instance = httpContext.Request.Path.Value;
        context.ProblemDetails.Extensions["traceId"] =
          Activity.Current?.TraceId.ToHexString() ?? httpContext.TraceIdentifier;
    }

    internal static int SelectStatusCode(Exception exception) =>
      exception is BadHttpRequestException badRequest
        ? badRequest.StatusCode
        : StatusCodes.Status500InternalServerError;
}
