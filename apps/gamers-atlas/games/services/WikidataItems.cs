using System.Globalization;
using System.Text.Json;
using GamesInfra;

namespace GamesServices;

/// <summary>Reads the JSON the Wikidata API returns for items.</summary>
public static class WikidataItems
{
    private const string PublicationDate = "P577";
    private const string IgdbGameId = "P5794";
    private const int YearPrecision = 9;
    private const int MonthPrecision = 10;

    /// <summary>The games in a response. An item with no title is left out.</summary>
    public static IReadOnlyList<Game> ReadGames(string json)
    {
        using var document = JsonDocument.Parse(json);

        return [.. document.RootElement.GetProperty("entities").EnumerateObject()
            .Select(entity => ReadGame(entity.Value))
            .OfType<Game>()];
    }

    private static Game? ReadGame(JsonElement item)
    {
        var title = ReadLabel(item, "en") ?? ReadLabel(item, "mul");

        return title is null
            ? null
            : new Game
            {
                Title = title,
                FirstReleased = ReadEarliestDate(item),
                WikidataId = item.GetProperty("id").GetString(),
                IgdbId = ReadValues(item, IgdbGameId).FirstOrDefault().GetStringOrNull()
            };
    }

    private static string? ReadLabel(JsonElement item, string language) =>
        item.TryGetProperty("labels", out var labels) && labels.TryGetProperty(language, out var label)
            ? label.GetProperty("value").GetString()
            : null;

    /// <summary>A property's values, preferred ones first. Deprecated and unknown ones are left out.</summary>
    private static IEnumerable<JsonElement> ReadValues(JsonElement item, string property) =>
        item.TryGetProperty("claims", out var claims) && claims.TryGetProperty(property, out var statements)
            ? statements.EnumerateArray()
                .Where(statement => statement.GetProperty("rank").GetString() != "deprecated"
                    && statement.GetProperty("mainsnak").GetProperty("snaktype").GetString() == "value")
                .OrderByDescending(statement => statement.GetProperty("rank").GetString() == "preferred")
                .Select(statement => statement.GetProperty("mainsnak").GetProperty("datavalue").GetProperty("value"))
            : [];

    /// <summary>
    /// The earliest publication date. A date known to the month or year counts as its first day, but
    /// ranks by its last, so an exact day inside that period wins. A vaguer one is ignored.
    /// </summary>
    private static DateOnly? ReadEarliestDate(JsonElement item) =>
        ReadValues(item, PublicationDate)
            .Where(value => value.GetProperty("precision").GetInt32() >= YearPrecision)
            .Select(ReadPeriod)
            .OrderBy(period => period.Last)
            .Select(period => (DateOnly?)period.First)
            .FirstOrDefault();

    private static (DateOnly First, DateOnly Last) ReadPeriod(JsonElement value)
    {
        // "+1995-00-00T00:00:00Z": Wikidata writes an unknown month or day as 00.
        var date = value.GetProperty("time").GetString()![1..11].Replace("-00", "-01", StringComparison.Ordinal);
        var first = DateOnly.ParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture);

        return value.GetProperty("precision").GetInt32() switch
        {
            YearPrecision => (first, new DateOnly(first.Year, 12, 31)),
            MonthPrecision => (first, first.AddMonths(1).AddDays(-1)),
            _ => (first, first)
        };
    }

    private static string? GetStringOrNull(this JsonElement value) =>
        value.ValueKind == JsonValueKind.String ? value.GetString() : null;
}
