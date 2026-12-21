using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Routing;

namespace DotnetApiUtils.Tests;

public class ApiErrorsRouteGroupExtensionsTests
{
    [Fact]
    public void ProducesApiProblems_RejectsNull()
    {
        Assert.Throws<ArgumentNullException>(() => ApiErrorsRouteGroupExtensions.ProducesApiProblems(null!));
    }

    [Fact]
    public void ProducesApiProblems_DeclaresTheProblemResponsesOnEveryEndpointOfTheGroup()
    {
        var app = WebApplication.CreateBuilder().Build();

        var group = app.MapGroup("/g").ProducesApiProblems();
        group.MapGet("/one", () => Results.Ok());
        group.MapGet("/two", () => Results.Ok());

        var endpoints = ((IEndpointRouteBuilder)app).DataSources
          .SelectMany(source => source.Endpoints)
          .ToList();

        Assert.Equal(2, endpoints.Count);

        foreach (var endpoint in endpoints)
        {
            var declared = endpoint.Metadata
              .OfType<IProducesResponseTypeMetadata>()
              .ToDictionary(metadata => metadata.StatusCode, metadata => metadata.ContentTypes.ToList());

            Assert.Contains("application/problem+json", declared[StatusCodes.Status400BadRequest]);
            Assert.Contains("application/problem+json", declared[StatusCodes.Status500InternalServerError]);
        }
    }

    [Fact]
    public void ProducesApiProblems_ReachesEndpointsMappedThroughNestedGroupsAndLibraryMethods()
    {
        var app = WebApplication.CreateBuilder().Build();

        var api = app.MapGroup(string.Empty).ProducesApiProblems();
        MapOrders(api);
        api.MapGroup("/v2").MapGet("/products", () => Results.Ok());

        var endpoints = ((IEndpointRouteBuilder)app).DataSources
          .SelectMany(source => source.Endpoints)
          .OfType<RouteEndpoint>()
          .ToDictionary(endpoint => endpoint.RoutePattern.RawText!);

        Assert.Equal(["/orders", "/v2/products"], endpoints.Keys.Order());

        foreach (var endpoint in endpoints.Values)
        {
            var statuses = endpoint.Metadata
              .OfType<IProducesResponseTypeMetadata>()
              .Select(metadata => metadata.StatusCode)
              .ToList();

            Assert.Contains(StatusCodes.Status400BadRequest, statuses);
            Assert.Contains(StatusCodes.Status500InternalServerError, statuses);
        }
    }

    // Stands in for an endpoint library: it maps onto whatever builder the host hands it.
    private static void MapOrders(IEndpointRouteBuilder routes) => routes.MapGet("/orders", () => Results.Ok());
}
