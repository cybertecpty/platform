namespace GamesServices.Tests;

public class WikidataItemsTests
{
    [Fact]
    public void Reads_the_title_date_and_IDs()
    {
        var game = Assert.Single(Read(
            """
            "labels": { "en": { "value": "Chrono Trigger" }, "mul": { "value": "Other" } },
            "claims": {
              "P577": [
                { "rank": "normal", "mainsnak": { "snaktype": "value", "datavalue": { "value": { "time": "+1995-08-22T00:00:00Z", "precision": 11 } } } },
                { "rank": "normal", "mainsnak": { "snaktype": "value", "datavalue": { "value": { "time": "+1995-03-11T00:00:00Z", "precision": 11 } } } }
              ],
              "P5794": [ { "rank": "normal", "mainsnak": { "snaktype": "value", "datavalue": { "value": "chrono-trigger" } } } ]
            }
            """));

        Assert.Equal("Chrono Trigger", game.Title);
        Assert.Equal(new DateOnly(1995, 3, 11), game.FirstReleased);
        Assert.Equal("Q1", game.WikidataId);
        Assert.Equal("chrono-trigger", game.IgdbId);
    }

    [Fact]
    public void Falls_back_to_the_language_neutral_title_with_nothing_else_known()
    {
        var game = Assert.Single(Read("""
            "labels": { "mul": { "value": "Tetris" } }
            """));

        Assert.Equal("Tetris", game.Title);
        Assert.Null(game.FirstReleased);
        Assert.Null(game.IgdbId);
    }

    [Theory]
    [InlineData("""
        "labels": { "fr": { "value": "Le jeu" } }
        """)]
    [InlineData("""
        "missing": ""
        """)]
    public void Skips_an_item_with_no_English_or_neutral_title(string item) => Assert.Empty(Read(item));

    [Theory]
    [InlineData("normal", "value", "+1995-00-00T00:00:00Z", 9, "1995-01-01")]
    [InlineData("normal", "value", "+1995-03-00T00:00:00Z", 10, "1995-03-01")]
    [InlineData("normal", "value", "+1990-00-00T00:00:00Z", 8, null)]
    [InlineData("deprecated", "value", "+1995-03-11T00:00:00Z", 11, null)]
    [InlineData("normal", "somevalue", "+1995-03-11T00:00:00Z", 11, null)]
    public void Reads_only_a_usable_date(string rank, string snak, string time, int precision, string? expected)
    {
        var game = Assert.Single(Read(
            $$"""
            "labels": { "en": { "value": "Doom" } },
            "claims": { "P577": [ { "rank": "{{rank}}", "mainsnak": { "snaktype": "{{snak}}",
              "datavalue": { "value": { "time": "{{time}}", "precision": {{precision}} } } } } ] }
            """));

        Assert.Equal(expected, game.FirstReleased?.ToString("yyyy-MM-dd", null));
    }

    [Theory]
    [InlineData("+1995-00-00T00:00:00Z", 9, "1995-03-11")]
    [InlineData("+1995-03-00T00:00:00Z", 10, "1995-03-11")]
    [InlineData("+1994-00-00T00:00:00Z", 9, "1994-01-01")]
    public void Prefers_an_exact_day_unless_a_vaguer_date_is_earlier(string time, int precision, string expected)
    {
        var game = Assert.Single(Read(
            $$"""
            "labels": { "en": { "value": "Doom" } },
            "claims": { "P577": [
              { "rank": "normal", "mainsnak": { "snaktype": "value",
                "datavalue": { "value": { "time": "{{time}}", "precision": {{precision}} } } } },
              { "rank": "normal", "mainsnak": { "snaktype": "value",
                "datavalue": { "value": { "time": "+1995-03-11T00:00:00Z", "precision": 11 } } } }
            ] }
            """));

        Assert.Equal(expected, game.FirstReleased?.ToString("yyyy-MM-dd", null));
    }

    private static IReadOnlyList<GamesInfra.Game> Read(string item) =>
        WikidataItems.ReadGames($$"""{ "entities": { "Q1": { "id": "Q1", {{item}} } } }""");
}
