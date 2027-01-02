using GamesInfra;
using GamesInfra.Tests;
using Microsoft.EntityFrameworkCore;

namespace GamesServices.Tests;

public class CatalogLoaderTests(PostgreSqlFixture database) : IClassFixture<PostgreSqlFixture>
{
    [Fact]
    public async Task Stores_the_games_and_then_refuses_to_load_again()
    {
        await using var catalog = database.CreateContext();

        await CatalogLoader.LoadAsync(catalog, [new Game { Title = "Doom" }]);
        await Assert.ThrowsAsync<InvalidOperationException>(
            () => CatalogLoader.LoadAsync(catalog, [new Game { Title = "Portal" }]));

        await using var reader = database.CreateContext();
        Assert.Equal("Doom", (await reader.Games.SingleAsync()).Title);
    }
}
