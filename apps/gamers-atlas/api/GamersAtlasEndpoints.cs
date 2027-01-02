// ============================================================================
// IMPORTANT: DO NOT REMOVE OR REWORD THE `dotnet-lib:` MARKER COMMENTS BELOW.
// The `dotnet-lib` generator adds a new api lib's lines above them.
// ============================================================================
internal static class GamersAtlasEndpoints
{
    public static void AddGamersAtlasDocuments(this IServiceCollection services)
    {
        services.AddOpenApi();
        // dotnet-lib: documents
    }

    public static void MapGamersAtlasEndpoints(this IEndpointRouteBuilder routes)
    {
        // dotnet-lib: endpoints
    }
}
