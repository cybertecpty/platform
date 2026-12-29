using GamingCollectionApi;

// ============================================================================
// IMPORTANT: DO NOT REMOVE OR REWORD THE `dotnet-lib:` MARKER COMMENTS BELOW.
// The `dotnet-lib` generator adds a new api lib's lines above them.
// ============================================================================
internal static class GamersSourceEndpoints
{
    public static void AddGamersSourceDocuments(this IServiceCollection services)
    {
        services.AddOpenApi("gaming-collection");
        // dotnet-lib: documents
    }

    public static void MapGamersSourceEndpoints(this IEndpointRouteBuilder routes)
    {
        routes.MapGamingCollectionEndpoints();
        // dotnet-lib: endpoints
    }
}
