using GamesInfra;
using Microsoft.EntityFrameworkCore;

namespace GamesServices;

public static class CatalogLoader
{
    /// <summary>Loads games into an empty catalog. To rebuild one, clear it first.</summary>
    public static async Task LoadAsync(GameCatalogDbContext catalog, IReadOnlyCollection<Game> games)
    {
        if (await catalog.Games.AnyAsync())
        {
            throw new InvalidOperationException("The database already holds games. Clear it before loading.");
        }

        catalog.Games.AddRange(games);
        await catalog.SaveChangesAsync();
    }
}
