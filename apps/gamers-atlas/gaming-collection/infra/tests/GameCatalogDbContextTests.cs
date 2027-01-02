using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace GamingCollectionInfra.Tests;

public class GameCatalogDbContextTests(PostgreSqlFixture database)
    : IClassFixture<PostgreSqlFixture>
{
    [Fact]
    public async Task Reads_back_a_saved_game()
    {
        var game = new Game
        {
            Title = "Chrono Trigger",
            FirstReleased = new DateOnly(1995, 3, 11),
            WikidataId = "Q1",
            IgdbId = "chrono-trigger"
        };

        await SaveAsync(game);

        Assert.Equivalent(game, await ReadAsync(game.Id), strict: true);
    }

    [Fact]
    public async Task Needs_only_a_title()
    {
        var first = new Game { Title = "Untitled Goose Game" };
        var second = new Game { Title = "Untitled Goose Game" };

        await SaveAsync(first, second);

        Assert.Equivalent(second, await ReadAsync(second.Id), strict: true);
    }

    [Fact]
    public async Task Rejects_a_second_game_with_the_same_Wikidata_ID()
    {
        await SaveAsync(new Game { Title = "Doom", WikidataId = "Q2" });

        var error = await Assert.ThrowsAsync<DbUpdateException>(
            () => SaveAsync(new Game { Title = "Doom II", WikidataId = "Q2" }));

        var cause = Assert.IsType<PostgresException>(error.InnerException);
        Assert.Equal(PostgresErrorCodes.UniqueViolation, cause.SqlState);
    }

    private async Task SaveAsync(params Game[] games)
    {
        await using var context = database.CreateContext();
        context.Games.AddRange(games);
        await context.SaveChangesAsync();
    }

    private async Task<Game> ReadAsync(Guid id)
    {
        await using var context = database.CreateContext();
        return await context.Games.SingleAsync(game => game.Id == id);
    }
}
