# gamers-atlas-import

Loads a saved Wikidata item file (the JSON the Wikidata API returns) into an empty game catalog
database, creating its tables if needed.

```powershell
$env:GAMERS_ATLAS_DATABASE = 'Host=localhost;Database=gamers_atlas;Username=postgres;Password=<password>'
dotnet run --project apps/gamers-atlas/import -- <item file>
```

The logic is in [`games-services`](../games/services).
