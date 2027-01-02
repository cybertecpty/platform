using Microsoft.EntityFrameworkCore;

namespace GamingCollectionInfra.Tests;

public class GameCatalogDbContextFactoryTests
{
    [Fact]
    public void Creates_a_PostgreSQL_context_with_no_database()
    {
        using var context = new GameCatalogDbContextFactory().CreateDbContext([]);

        Assert.True(context.Database.IsNpgsql());
    }
}
