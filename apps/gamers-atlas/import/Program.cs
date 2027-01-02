using GamesInfra;
using GamesServices;
using Microsoft.EntityFrameworkCore;

const string ConnectionVariable = "GAMERS_ATLAS_DATABASE";

var connection = Environment.GetEnvironmentVariable(ConnectionVariable);

if (args is not [var file] || string.IsNullOrEmpty(connection))
{
    Console.Error.WriteLine($"Usage: gamers-atlas-import <item file>, with {ConnectionVariable} set to the connection string.");
    return 1;
}

var games = WikidataItems.ReadGames(await File.ReadAllTextAsync(file));

await using var catalog = new GameCatalogDbContext(
    new DbContextOptionsBuilder<GameCatalogDbContext>().UseNpgsql(connection).Options);
await catalog.Database.MigrateAsync();
await CatalogLoader.LoadAsync(catalog, games);

Console.WriteLine($"Loaded {games.Count} games.");
return 0;
