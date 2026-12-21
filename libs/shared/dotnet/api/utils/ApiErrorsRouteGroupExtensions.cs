using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace DotnetApiUtils;

public static class ApiErrorsRouteGroupExtensions
{
    /// <summary>
    /// Declares the problem responses every endpoint of the group can return, once, so the OpenAPI
    /// document lists them without a declaration per endpoint (ADR 0024).
    /// </summary>
    public static RouteGroupBuilder ProducesApiProblems(this RouteGroupBuilder group)
    {
        ArgumentNullException.ThrowIfNull(group);

        group.ProducesValidationProblem(StatusCodes.Status400BadRequest);
        group.ProducesProblem(StatusCodes.Status500InternalServerError);

        return group;
    }
}
