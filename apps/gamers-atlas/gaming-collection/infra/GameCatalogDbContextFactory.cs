using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace GamingCollectionInfra;

/// <summary>Lets <c>dotnet ef</c> create the context to write migrations, with no database.</summary>
public class GameCatalogDbContextFactory : IDesignTimeDbContextFactory<GameCatalogDbContext>
{
    public GameCatalogDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<GameCatalogDbContext>().UseNpgsql().Options);
}
