# 28. The game catalog is in PostgreSQL on Neon, accessed with EF Core

- Status: accepted
- Date: 2027-01-01
- Deciders: djmcgrath
- Implemented by: not built yet; planned in the wayfinder map, issue #622

## Context and problem statement

A new `gamers-atlas` API will hold the video game catalog and be the only game data source for the
`gamers-source` app. The catalog is seeded once from Wikidata. It needs a database engine, a place
to host it in production and a .NET data access library. Users' collections will be stored later.

## Decision drivers

- The catalog is a model of linked records.
- Running cost.

## Considered options

### Engine and hosting

1. **PostgreSQL on the Neon free plan.** **(chosen)**
2. **PostgreSQL on Azure Database for PostgreSQL.** The main alternative. Rejected on cost: a B1ms
   server is about $16 a month at East US list price.
3. **PostgreSQL on the Supabase free plan.** Rejected: it has a 500 MB limit and pauses after low
   activity.

### Data access

A. **Entity Framework Core.** **(chosen)**
B. **Dapper.** You write the SQL and it maps the results to objects, with no change tracking or
migrations.

The reason for choosing EF Core over Dapper was not recorded.

## Decision outcome

The database is **PostgreSQL**, hosted in production on the **Neon free plan** and accessed with
**EF Core**.

## Consequences

- The database has to fit within Neon's 1 GB.
- The database sleeps when idle, so the first request after that waits while it wakes.

### To verify during the build

- The seeded database fits within 1 GB.
- The delay when the database wakes from idle is acceptable.

## More information

- [Which database holds the catalog?](https://github.com/cybertecpty/platform/issues/628): the
  engine and hosting decision.
- [`CONTEXT.md`](../../CONTEXT.md): what a game and a release are.
