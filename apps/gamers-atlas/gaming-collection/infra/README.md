# gaming-collection-infra

The game catalog's PostgreSQL schema and EF Core context (ADR 0028).

After changing the model, add a migration:

```powershell
dotnet tool restore
dotnet ef migrations add <Name> --project apps/gamers-atlas/gaming-collection/infra
```

The tests start a real PostgreSQL with Testcontainers, so Docker must be running.
