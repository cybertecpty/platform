# 28. The game catalog is in PostgreSQL on Neon, accessed with EF Core

- Status: accepted
- Date: 2027-01-01
- Deciders: djmcgrath
- Implemented by: being built; planned in the wayfinder map, issue #622. `gaming-collection-infra` holds
  the context and migrations (#632).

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

A. **Entity Framework Core.** **(chosen)** It is Microsoft's standard library and generates the
table-change scripts (migrations).
B. **Dapper.** Rejected: it is smaller, but the SQL is written by hand.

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

## Amendment (2027-01-01): database tests use Testcontainers

- Status: accepted
- Deciders: djmcgrath
- Implemented by: `gaming-collection-infra-tests` (#632)

Database tests run against a real PostgreSQL that **Testcontainers** starts in Docker, the same way
locally and in CI. A PostgreSQL service in the CI workflow was rejected, because each developer
would need a database of their own. EF Core's in-memory provider was rejected, because it does not
run the migrations or enforce unique indexes.

Running these tests needs Docker.
