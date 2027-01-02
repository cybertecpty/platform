namespace GamingCollectionInfra;

/// <summary>One catalog entry for a title across all its platforms.</summary>
public class Game
{
    public Guid Id { get; set; }

    public required string Title { get; set; }

    public DateOnly? FirstReleased { get; set; }

    public string? WikidataId { get; set; }

    public string? IgdbId { get; set; }
}
