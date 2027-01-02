using Microsoft.EntityFrameworkCore;
using Testcontainers.PostgreSql;

namespace GamingCollectionInfra.Tests;

/// <summary>A throwaway PostgreSQL, started empty and then migrated. Needs Docker.</summary>
public sealed class PostgreSqlFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer _container =
        new PostgreSqlBuilder("postgres:17-alpine").Build();

    public GameCatalogDbContext CreateContext() =>
        new(new DbContextOptionsBuilder<GameCatalogDbContext>()
            .UseNpgsql(_container.GetConnectionString())
            .Options);

    public async Task InitializeAsync()
    {
        await _container.StartAsync();
        await using var context = CreateContext();
        await context.Database.MigrateAsync();
    }

    public Task DisposeAsync() => _container.DisposeAsync().AsTask();
}
