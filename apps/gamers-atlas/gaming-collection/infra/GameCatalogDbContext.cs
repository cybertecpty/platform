using Microsoft.EntityFrameworkCore;

namespace GamingCollectionInfra;

public class GameCatalogDbContext(DbContextOptions<GameCatalogDbContext> options)
    : DbContext(options)
{
    public DbSet<Game> Games => Set<Game>();

    protected override void OnModelCreating(ModelBuilder modelBuilder) =>
        // PostgreSQL treats blank values as distinct, so many games can lack a Wikidata ID.
        modelBuilder.Entity<Game>().HasIndex(game => game.WikidataId).IsUnique();
}
