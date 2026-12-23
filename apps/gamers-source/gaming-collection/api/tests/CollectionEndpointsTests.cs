using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Routing;

namespace GamingCollectionApi.Tests;

public class CollectionEndpointsTests
{
    [Fact]
    public void GetCollection_ReturnsTheCollectionWithThatId()
    {
        var result = Assert.IsType<Ok<CollectionDetails>>(
          CollectionEndpoints.GetCollection(SeedData.CollectionId).Result);

        Assert.Equal(SeedData.UserId, result.Value?.UserId);
    }

    [Fact]
    public void GetCollection_ReturnsNotFoundForAnUnknownId()
    {
        Assert.IsType<NotFound>(CollectionEndpoints.GetCollection(Guid.NewGuid()).Result);
    }

    [Fact]
    public void MapGamingCollectionEndpoints_MapsTheCollectionRoute()
    {
        var app = WebApplication.CreateBuilder().Build();

        app.MapGamingCollectionEndpoints();

        var routes = ((IEndpointRouteBuilder)app).DataSources
          .SelectMany(source => source.Endpoints)
          .OfType<RouteEndpoint>()
          .Select(endpoint => endpoint.RoutePattern.RawText);

        Assert.Contains("/collections/{collectionId:guid}", routes);
    }

    [Fact]
    public void MapGamingCollectionEndpoints_PutsEveryRouteInTheDomainDocument()
    {
        var app = WebApplication.CreateBuilder().Build();

        app.MapGamingCollectionEndpoints();

        var endpoints = ((IEndpointRouteBuilder)app).DataSources.SelectMany(source => source.Endpoints).ToList();

        Assert.NotEmpty(endpoints);
        Assert.All(endpoints, endpoint => Assert.Equal(
          CollectionEndpoints.DocumentName,
          endpoint.Metadata.GetMetadata<IEndpointGroupNameMetadata>()?.EndpointGroupName));
    }

    [Fact]
    public void MapGamingCollectionEndpoints_DeclaresTheCollectionAsTheSuccessResponse()
    {
        var app = WebApplication.CreateBuilder().Build();

        app.MapGamingCollectionEndpoints();

        var responses = ((IEndpointRouteBuilder)app).DataSources
          .SelectMany(source => source.Endpoints)
          .SelectMany(endpoint => endpoint.Metadata.GetOrderedMetadata<IProducesResponseTypeMetadata>());

        Assert.Contains(responses, response => response.StatusCode == 200 && response.Type == typeof(CollectionDetails));
    }

    [Fact]
    public void MapGamingCollectionEndpoints_RejectsNull()
    {
        Assert.Throws<ArgumentNullException>(() => CollectionEndpoints.MapGamingCollectionEndpoints(null!));
    }
}
