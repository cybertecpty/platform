using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;

namespace GamingCollectionApi;

public static class CollectionEndpoints
{
    /// <summary>The OpenAPI document that describes these endpoints.</summary>
    public const string DocumentName = "gaming-collection";

    public static IEndpointRouteBuilder MapGamingCollectionEndpoints(this IEndpointRouteBuilder routes)
    {
        ArgumentNullException.ThrowIfNull(routes);

        var collections = routes.MapGroup(string.Empty).WithGroupName(DocumentName);

        collections.MapGet("/collections/{collectionId:guid}", GetCollection).WithName("GetCollection");

        return routes;
    }

    public static Results<Ok<CollectionDetails>, NotFound> GetCollection(Guid collectionId) =>
      SeedData.Collections.FirstOrDefault(collection => collection.Id == collectionId) is { } found
        ? TypedResults.Ok(found)
        : TypedResults.NotFound();
}
