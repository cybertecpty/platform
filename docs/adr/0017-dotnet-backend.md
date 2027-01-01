# 17. ASP.NET Core as the backend stack, replacing NestJS

- Status: accepted (amended 2026-10-20: the TypeScript test runner is **Vitest**, not Jest —
  see ADR 0018. Every .NET decision here stands. Amended 2026-10-21: scratch observations of
  `@nx/dotnet`, recorded at the end. Amended 2026-12-20: backend libraries are scaffolded by a
  generator.)
- Date: 2026-10-20
- Deciders: djmcgrath
- Supersedes: the backend half of ADR 0005 (`application-frameworks`) — its Angular,
  TypeScript-layout, and pnpm decisions are untouched
- Implemented by: this ADR plus the dated amendments in ADRs 0004, 0005 and 0007, and
  the stack / test-runner / tag wording in `docs/agents/conventions.md`. The tooling
  (`@nx/dotnet`, `global.json`, `Directory.Build.props`, `.editorconfig`, CI
  `setup-dotnet`) and the removal of `@nx/nest` / `@nestjs/schematics` are separate
  tickets; issue #194

## Context and problem statement

ADR 0005 locks **NestJS** as the backend framework, and ADRs 0003, 0004 and 0007 are
written around that pairing — the `type:api` / `type:services` tags are described in
Nest's vocabulary, `type:models` is a zod wire contract shared between a TypeScript
frontend and a TypeScript backend, and ADR 0007's "one runner" argument rests on
`@nx/nest` only scaffolding Jest.

The backend is moving to **.NET (ASP.NET Core)** so the repo shows .NET paired with
Angular. The driver is the **job market for fullstack .NET + Angular**, not a technical
wall in Nest: Nest would work. That is an unusual reason to reverse an accepted ADR, which
is exactly why it needs recording — nothing in the code will explain it.

No NestJS application code exists. `packages/` holds no Nest project; the only trace is
the `@nx/nest` / `@nestjs/schematics` devDependencies and the generator defaults that
mention them. So this is a **documentation decision, not a migration**. Until it is
recorded, three accepted ADRs contradict the direction of travel and every follow-up
ticket has nothing to cite.

## Decision drivers

- **Career and job-market value of fullstack .NET + Angular.** Stated plainly because it
  is the whole reason: .NET + Angular is a common enterprise pairing, and the repo is the
  portfolio that demonstrates it. No technical deficiency in NestJS is being claimed.
- Decide while the workspace is empty of backend code — the same argument ADR 0005 made
  for fixing the TypeScript layout before any project depended on it.
- Keep every existing convention that does not actually depend on the backend being
  TypeScript: the three-axis tag system (ADR 0004), the lib and app layouts (ADRs 0009 /
  0010), the 80% coverage floor (ADR 0007), the frontend bundle bans (ADR 0003).
- A cross-language workspace must not grow a second way of doing anything that Nx already
  does once. Tags, project graph, `affected`, caching and CI stay the single mechanism.
- Don't pay for Nx Enterprise. Anything whose only implementation is an Enterprise feature
  has to be solved another way or dropped.
- The frontend must not lose its typed wire contract. Losing TypeScript on the backend
  loses the shared source of truth; something has to replace it.

## Considered options

### Backend stack

1. **ASP.NET Core (.NET).** **(chosen)**
2. **Stay on NestJS** — ADR 0005 as accepted. Technically fine; does not serve the driver.
3. **A third stack alongside Nest** (Nest kept, .NET added for new services). Rejected: two
   backend stacks is two sets of tooling, tags, CI wiring and conventions for a
   single-maintainer workspace, and ADR 0004's `type:` catalog would have to describe both.

### Nx integration

A. **The official `@nx/dotnet` plugin, with `dotnet new` for scaffolding.** **(chosen)**
B. **`@nx-dotnet/core`** — the established community plugin. Rejected: a first-party plugin
on the workspace's own Nx version is the same reasoning ADR 0005 used to pick
`@nx/angular` / `@nx/nest` over hand-wiring, and it tracks `nx migrate`.
C. **No plugin** — hand-written `project.json` targets shelling out to `dotnet`. Rejected:
it reimplements inference, dependency edges and caching by hand.

### API contract

A. **Code-first: ASP.NET Core emits OpenAPI, a generated TypeScript client lib is the
frontend's contract.** **(chosen)**
B. **Schema-first**: hand-written OpenAPI document as the source of truth, generating both
the C# server types and the TS client. Rejected: a third artifact to keep in sync, and it
gives up the compiler as the contract's author.
C. **Hand-written TypeScript client** against a documented API. Rejected: that is the drift
`type:models` existed to prevent — it just moves the hand-maintained duplicate.

### Backend module boundaries

A. **A DIY check over `type:` edges between backend .NET projects**, reading ADR 0004's
matrix. **(chosen)**
B. **Nx Conformance rules** — rejected: Nx Enterprise only, and this workspace is not on
Enterprise.
C. **Nothing — review only.** Rejected for the reason ADR 0004 rejected the same option:
drift is invisible until someone maps the graph.
D. **`.NET`-native layering tools** (NetArchTest, ArchUnitNET) as architecture tests.
Rejected as the primary mechanism: the rules would live in C# test code, duplicating
ADR 0004's matrix in a second place and a second language, and they cannot see Nx tags.

### .NET test runner

A. **xUnit with coverlet.** **(chosen)**
B. **NUnit** or **MSTest**. Rejected: xUnit is the default `dotnet new` test template and the
de facto standard for new ASP.NET Core work; nothing here needs the alternatives'
features.

### Lint and format

A. **Built-in Roslyn analyzers with warnings as errors, plus `dotnet format
   --verify-no-changes`.** **(chosen)**
B. **Third-party analyzers** (StyleCop.Analyzers, SonarAnalyzer, Roslynator). Rejected for
now: the built-in analyzer set is already substantial and ships with the SDK, so it costs
no dependency and no version pinning. Revisit only if a concrete gap appears.

### SDK version and upgrade cadence

A. **.NET 10 LTS, pinned by `global.json`, upgraded only on the next LTS.** **(chosen)**
B. **Track the newest SDK**, STS releases included. Rejected: an STS release is supported for
18 months, so the workspace would be forced onto a new major roughly every six months for
features nothing here needs — the opposite of the "track what the pinned plugin supports,
not latest" rule ADR 0005 applied to Angular and Nest.
C. **No `global.json`** — build on whatever SDK is installed. Rejected: the SDK version then
differs between a developer machine and CI silently, which is exactly the class of drift
`global.json` exists to close.

## Decision outcome

**The backend is ASP.NET Core on .NET, integrated through the official `@nx/dotnet`
plugin. ADR 0005's NestJS decision is superseded; its Angular and TypeScript-layout
decisions stand.**

### API contract — code-first, generated TypeScript client

- **ASP.NET Core is the source of truth.** The C# types and endpoints are authored first and
  the framework emits the OpenAPI document — code-first, not schema-first.
- **A generated TypeScript client lib replaces the zod-based `type:models`** as the
  frontend's contract. The frontend imports its request/response types and its HTTP calls
  from that lib, as it would have imported zod-inferred types before.
- That lib is **derived output**, tagged **`platform:frontend`**, and is **never hand-edited**.
  A change to the contract is a change to the C# code followed by a regeneration.
- **ADR 0003's zod bans stay exactly as they are.** `zod` and `zod/v4` remain banned on
  `platform:frontend` and `platform:shared`; `zod/mini`, `zod/v4/mini` and `zod/v4/core` remain
  allowed. The bans
  are about bundle size, not about where the contract comes from, so frontend-side
  validation written in zod is still written in `zod/mini`.

### Tooling — `@nx/dotnet` plus `dotnet new`

- **`@nx/dotnet`** is the integration: target inference, caching, and `affected` for .NET
  projects, pinned to the workspace Nx version like every other `@nx/*` package.
- **Scaffolding is `dotnet new`**, not an Nx generator. `@nx/dotnet` ships no project
  generators (documented, not observed — unverified item 0), so a new .NET project is created
  with the .NET CLI and then given the Nx
  metadata this ADR requires (`project.json` with explicit tags, placement per ADRs 0009 /
  0010, an entry in the root solution). _Superseded for backend libraries by the 2026-12-20
  amendment: the `dotnet-lib` generator does this._
- **No Nx Enterprise, therefore no Nx Conformance.** Any rule that would have been a
  Conformance rule has to be solved with a checked-in script or dropped.

### Backend module boundaries — a DIY check

`@nx/dotnet` ships no module-boundaries rule (documented, not observed — unverified item 0),
and `@nx/enforce-module-boundaries` only reads
**TypeScript imports** — a C# `ProjectReference` is invisible to it. ADR 0004's matrix would
therefore go unenforced across the entire backend.

- **The chosen approach is a DIY check** that walks `type:` edges **between backend .NET
  projects** and fails on a disallowed edge, reading **ADR 0004's matrix** rather than
  restating it. **The matrix stays the single source of truth** — the check reads it rather
  than keeping a second copy. What that means mechanically (most likely: lifting the matrix
  out of `eslint.config.mjs` into a module both the ESLint config and the check import) is an
  implementation question for the ticket that builds it, not a decision here.
- Scope: backend-to-backend .NET edges. TypeScript-to-TypeScript edges stay with
  `@nx/enforce-module-boundaries`; there is no C#-to-TypeScript edge to check (the only link
  is the generated client, which is derived output).
- Where the check lives and how it runs is likewise left to that ticket; a `platform:tools`
  project with a CI target alongside `lint` is the obvious shape, given its feasibility is
  unverified.

### Tests — xUnit with coverlet

- **xUnit is the .NET test runner**, with **coverlet** for coverage.
- **An 80% floor, gated in CI only** — the same number and the same CI-only enforcement as
  ADR 0007's Jest `coverageThreshold` (`collectCoverage: !!process.env.CI`). The local inner
  loop stays fast; coverage is opt-in locally.
- **Test projects are separate `.csproj` files**, nested in a **`tests/` folder inside the
  project they test**, and tagged **`type:testing`**. One tested project, one `tests/` folder
  beside its source.
- **Jest remains the runner for Angular and TypeScript libs** (ADR 0007). This adds a second
  runner for a second language; it does not reopen ADR 0007's one-runner-per-language
  decision. The Astro/Vitest exception is likewise unchanged.

### Lint and format — built-in analyzers, warnings as errors

- **The SDK's built-in Roslyn analyzers are on and warnings are errors**, so an analyzer
  finding fails the build rather than scrolling past in a log.
- **`dotnet format --verify-no-changes`** is the format gate, the .NET counterpart of
  `nx format:check`. Formatting is checked, never auto-applied in CI.
- **No third-party analyzer packages.**

### Tags — names unchanged, backend descriptions reworded

Every `platform:` and `type:` **name** in ADR 0004 is unchanged. No tag is added, removed or
renamed, so ADR 0004's "value sets are closed" rule is not reopened — only the prose
describing three of them:

| tag                | was                                                        | now                                                     |
| ------------------ | ---------------------------------------------------------- | ------------------------------------------------------- |
| `platform:backend` | Node only (NestJS)                                         | .NET only (ASP.NET Core)                                |
| `type:app`         | deployable application (Angular or Nest)                   | deployable application (Angular or ASP.NET Core)        |
| `type:api`         | Nest controllers, resolvers, DTOs                          | ASP.NET Core controllers / endpoints and DTOs           |
| `type:services`    | Nest injectable providers: business logic, orchestration   | .NET injectable services: business logic, orchestration |
| `type:models`      | wire contracts: zod schemas + inferred types, shared FE/BE | removed — see the 2026-11-13 amendment                  |

`type:models` was the one semantic change: it stopped being a hand-written contract shared by
both sides and became derived frontend output. The 2026-11-13 amendment removes the tag and
moves the generated types into `type:types`.

### Layout

- **.NET projects follow ADRs 0009 and 0010** — the same paths and derived names as any other
  project. A backend app is `apps/<name>`; a backend lib is
  `libs/<domain>[/<subdomain>...]/[<group>/]<type>`.
- **A `project.json` sits beside each `.csproj`**, carrying the three explicit tags. Tags are
  never inferred from the `.csproj`.
- **One root solution file** lists every .NET project.
- **Assembly name and root namespace are PascalCase**, derived from the project's kebab-case
  Nx name (`checkout-api` → `CheckoutApi`). The Nx project name stays kebab-case, as
  everywhere else.

### Locked parameters

- **Backend stack: ASP.NET Core on .NET. Frontend: Angular** (ADR 0005, unchanged).
- **.NET 10 LTS, pinned by `global.json`.** Upgrades happen **only on the next LTS** — no
  STS release is adopted. A move off LTS cadence requires reopening this ADR.
- **Angular and .NET are the only application stacks**, plus **Astro for static content
  sites** (ADR 0012, ADR 0005's 2026-09-23 amendment). A third application stack requires a
  new ADR and, per ADR 0004, possibly new `type:` values.
- **`@nx/dotnet` is the integration**, pinned to the workspace Nx version; `@nx-dotnet/core`
  is rejected. Adding .NET capability goes through the plugin and `dotnet new`, not
  hand-written targets.
- **No Nx Enterprise**, therefore no Nx Conformance rules anywhere in the workspace.
- **Generated server-contract types live in `type:types` libs** — `platform:shared`,
  derived, never hand-edited (2026-11-13 and 2026-12-28 amendments).
- **Test runners: xUnit (+ coverlet) for .NET, Jest for Angular and TypeScript libs**, Vitest
  for Astro sites. 80% coverage floor on both, CI-gated.
- **Warnings are errors** for .NET builds, and `dotnet format --verify-no-changes` gates
  formatting. No third-party analyzers.
- **Tag names are unchanged.** Only the descriptions above are reworded.

## Unverified until the first .NET project exists

Nothing in this ADR has been exercised against a real `.csproj` — there is none. The
following are **decisions taken on documented behaviour, not observed behaviour**. The first
.NET project in this workspace (a walking skeleton: one ASP.NET Core app, one backend lib,
one test project, one generated client) **confirms or corrects each of them**, and this ADR
gets a dated amendment either way.

0. **`@nx/dotnet`'s shape, before anything it does.** The plugin is not installed in this
   workspace — it is absent from `pnpm-lock.yaml` and `node_modules/@nx`. That it is
   first-party, that a release exists for the pinned workspace Nx version, that it ships **no
   project generators** (hence `dotnet new`), and that it ships **no module-boundaries rule**
   (hence the DIY check) are all read from its documentation, not observed here. Two of this
   ADR's choices rest on them, so this item is checked first: `pnpm add -D @nx/dotnet` at the
   pinned version, then read what the installed plugin actually provides.
1. **How `@nx/dotnet` assigns tags to a project.** This ADR requires a `project.json` beside
   each `.csproj` carrying the three explicit tags. Whether the plugin reads tags from there,
   infers its own, or ignores them is unverified.
2. **That `@nx/dotnet` turns `ProjectReference` into Nx dependency edges.** Documented, not
   yet observed here. The DIY boundary check, `affected`, and caching all depend on it.
3. **That the DIY boundary check is feasible** — that the edges it needs are in the project
   graph (item 2) and that ADR 0004's matrix can be read from a shared module by both the
   ESLint config and the check without duplicating it.
4. **That OpenAPI client generation works** end to end: ASP.NET Core emits a usable OpenAPI
   document, a generator turns it into a TypeScript client lib, and that lib satisfies
   ADR 0003's bundle rules and the frontend's needs.
5. **Whether ASP.NET integration tests can reference the host app.**
   `WebApplicationFactory`-style integration tests need a reference to the app under test,
   but ADR 0004's matrix says `type:testing` **may not depend on `type:app`**. Two options,
   neither chosen yet: **keep the host thin** so integration tests target a referenced lib
   rather than the app project, or **amend ADR 0004's matrix** for that one edge. The
   skeleton decides which.
6. **`@nx/dotnet` support for the .NET 10 SDK.** The plugin version pinned to the workspace
   Nx version has to work with .NET 10; if it does not, either the pin or the SDK version has
   to move, and this ADR records which.

## Consequences

### Positive

- The three ADRs that assumed a TypeScript backend no longer contradict the direction of
  travel, and follow-up tickets have something to cite.
- The driver is on the record. Someone reading the code later cannot derive "job market" from
  a `.csproj`, and without it this looks like an unmotivated reversal.
- The decision lands against **zero backend code** — the cheapest it will ever be, the same
  window ADR 0005 used for the TypeScript layout.
- Everything that did not actually depend on the backend's language is kept: tags, layout,
  the coverage floor, the frontend bans, the branch model, CI.
- The contract gains a compiler as its author: the TypeScript client cannot drift from the C#
  endpoints without a regeneration step that shows up in a diff.

### Negative / risks

- **The workspace becomes polyglot.** Two toolchains, two test runners, two format gates, two
  lint mechanisms, and a CI job that needs a .NET SDK as well as Node. Every future "how do we
  do X" question has two answers.
- **Module boundaries across the backend are now our own code to write and maintain** (the
  DIY check), where the frontend gets it from a maintained Nx rule. If the check is
  infeasible (unverified item 3), ADR 0004's matrix is simply unenforced on the backend.
- **The frontend's contract is now generated**, so it depends on a generation step being run
  and committed. A stale client compiles fine and fails at runtime — the regeneration has to
  be enforced somewhere (a CI check that regeneration is a no-op is the obvious candidate;
  not decided here).
- **One DI model across the stack is no longer a selling point** — it was an explicit driver in
  ADR 0005. Angular DI and .NET DI are similar in spirit but not the same thing, and the
  "one language" argument is gone outright.
- **`type:models` loses its shared source of truth.** The backend's DTOs and the frontend's
  client types are the same contract expressed twice, kept in sync by codegen rather than by
  the type system.
- **Most of this ADR was unverified when written** (see the section above; the 2026-10-27
  amendment records what the first project confirmed). The decisions are
  reasoned, not demonstrated, and the first real project is expected to correct some of them.
- `.NET 10` LTS-only upgrades mean up to a year behind the newest SDK features, by choice.

## More information

- ADR 0005 (`application-frameworks`) — the superseded NestJS decision; its Angular,
  path-alias TypeScript and pnpm decisions are unaffected. See its 2026-10-20 amendment.
- ADR 0004 (`nx-module-boundaries`) — the three-axis tag system and the constraint matrix this
  ADR rewords three descriptions of and proposes to enforce with a DIY check. See its
  2026-10-20 amendment.
- ADR 0007 (`jest-test-runner`) — Jest for Angular and TypeScript libs, the 80% CI-gated
  coverage floor this ADR mirrors for xUnit. See its 2026-10-20 amendment.
- ADR 0018 (`vitest-test-runner`) — supersedes ADR 0007's runner choice. The TypeScript
  runner named in this ADR's locked parameters is now Vitest; the 80% CI-gated floor this
  ADR mirrors for xUnit is unchanged.
- ADR 0003 (`frontend-bundle-hygiene`) — the zod and lodash entry-point bans, unchanged.
- ADRs 0009 / 0010 (`lib-directory-layout`, `app-directory-layout`) — the paths and derived
  names .NET projects follow.
- ADR 0012 (`astro-content-sites`) — the other non-Angular stack, and why it is an exception
  rather than a precedent.
- ADR 0011 (`release-flow`) — out of scope here; a .NET release path is its own decision.
- `docs/agents/conventions.md` §9, §11 — the stack, test-runner and tag wording updated to
  match this ADR.
- Nx docs: the `@nx/dotnet` plugin overview; Nx Conformance (Enterprise-only).
- .NET docs: `global.json` SDK pinning, the .NET support policy (LTS vs STS), ASP.NET Core
  OpenAPI support, `dotnet format`, and the SDK's built-in analyzer rule sets.

## Amendment (2026-10-20): the TypeScript test runner is Vitest — see ADR 0018

- Status: accepted
- Deciders: djmcgrath
- Implemented by: ADR 0018 (`vitest-test-runner`)

This ADR named **Jest** as the runner for Angular and TypeScript libs, and its 2026-10-20
amendment to ADR 0007 argued that nothing on the TypeScript side had changed. ADR 0018
reopens that on different grounds — **Angular 22 made Vitest its own default** and
deprecated Karma — and supersedes ADR 0007's runner choice. This amendment records what that
changes here.

### Superseded here

- **The locked parameter** "Test runners: xUnit (+ coverlet) for .NET, Jest for Angular and
  TypeScript libs, Vitest for Astro sites" — read it as **"xUnit (+ coverlet) for .NET,
  Vitest for every TypeScript project"**. Astro is no longer an exception, so the list is two
  runners, not three.
- **The "Tests — xUnit with coverlet" bullet** reading "**Jest remains the runner for Angular
  and TypeScript libs** (ADR 0007) … The Astro/Vitest exception is likewise unchanged" — read
  "Jest" as **"Vitest"**, and drop the Astro clause: there is no exception left to be
  unchanged.
- The **one-runner-per-language** principle that bullet asserted is **not** superseded. It
  still holds, and the count is still one runner per language. Only TypeScript's runner
  changed.

### Unchanged here

- **Every .NET decision**: xUnit with coverlet, the 80% floor gated in CI only, test projects
  as separate `.csproj` files in a `tests/` folder inside the project they test and tagged
  `type:testing`.
- **The coverage policy is still one number across both languages** — 80%, CI-gated — which
  was the point of mirroring ADR 0007 in the first place. ADR 0018 carries that policy
  forward verbatim onto Vitest.
- **The coverlet wiring reaches the PR comment.** Coverlet writes `coverage.json` and lcov
  `coverage.info` to `coverage/{projectRoot}` (`CoverletOutputFormat` in
  `Directory.Build.props`), and CI uploads the lcov file to Codecov (ADR 0007, 2026-11-10
  amendment), so a .NET project's coverage and the lines a PR adds to C# appear in its PR comment.
  `@nx/dotnet` infers only `TestResults` as an output of `test`, so `@cybertecpty/dotnet-plugin`
  adds `{workspaceRoot}/coverage/{projectRoot}` to the `test` target of every .NET project tagged
  `type:testing`; without it a cache hit would restore no report. The plugin also infers a cached `check-coverage-output` target on those projects that reads the resolved project graph and fails CI if their `test` outputs lack it, since a plugin reorder in `nx.json` would otherwise drop it silently. Its inputs include `nx.json` and the `@nx/dotnet` version, so a change to the resolved outputs invalidates the cache.
- **Unverified item 5** (`type:testing` may not depend on `type:app`, which
  `WebApplicationFactory` integration tests need) is a tag-matrix question, not a runner
  question, and is unaffected.

### Consequences

- The "two test runners" count in Negative / risks above becomes accurate rather than
  understated: it was really three (Jest, Vitest for Astro, xUnit) and is now two.
- The `@nx/nest:library` generator-defaults entry this ADR orphaned is deleted by ADR 0018's
  migration rather than by the `@nx/nest` removal ticket — whichever lands first takes it.

## Amendment (2026-10-21): what a scratch `@nx/dotnet` workspace showed

- Status: accepted
- Deciders: djmcgrath
- Implemented by: issue #195 (the DIY boundary check)

"Unverified until the first .NET project exists" above left six decisions resting on the
plugin's documentation. Before building the boundary check, a **throwaway** experiment checked
the ones it depends on: a scratch worktree off `develop`, `@nx/dotnet@23.1.1` (the workspace Nx
version) added and registered in `nx.json`, two `net10.0` class libraries under `backend/`
(`Domain`, and `Api` with a `ProjectReference` to it), the .NET 10 SDK (10.0.102), then
`nx graph` and `nx show project`. It was deleted afterwards. It is weaker evidence than the
walking skeleton the original wording calls for, so the items below stay open until that
skeleton confirms them on the real layout.

### Observed

- **Item 1, tags.** A `project.json` beside the `.csproj` containing only `"tags": [...]` is
  merged into the node: `tags` came through, and the plugin's inferred targets (`build`,
  `build:release`, `restore`, `clean`, `watch`, `pack`) stayed. Without it, tags are empty.
  The plugin infers none of its own. ADR 0004's three explicit tags therefore work as this ADR
  required.
- **Item 2, edges.** A `ProjectReference` appears as a `static` graph dependency
  (`Api` -> `Domain`) with no further configuration.
- **Item 3, feasibility.** The edges and tags the check needs are in the project graph. The
  matrix half is done: it lives in `dep-constraints-const.mts` (#216), read by the ESLint
  config.
- **Item 0, partly.** `@nx/dotnet` has a release at the pinned workspace version and installs
  there. Its source shows no module-boundaries rule. Its project generators were not checked,
  so "ships no project generators" (hence `dotnet new`) is still read from documentation.
- **Item 6, partly.** The plugin's analyzer read `net10.0` projects under the .NET 10 SDK and
  produced nodes. Nothing was built or tested, so full support is not confirmed.

Two facts the check relies on, not in the original wording: every .NET node carries
`metadata.technologies: ["dotnet", "C#"]`, which is how the check tells .NET projects from
TypeScript ones; and, by default, the plugin names a project after its `.csproj` file (`Api`,
`Domain`), not kebab-case. The next section shows an explicit `name` in `project.json` overrides
that.

### A second scratch run: nested roots and a test project's edges

A second throwaway workspace, built the same way, put an xUnit project inside each of a class
library and a web app, under a `tests/` folder as the Layout section describes, with explicit
tags on all four projects.

- **Nested roots work.** All four were separate projects with their own roots and tags, and
  each test project had an edge to the project it tests. Test projects were given a `test`
  target and the app `run` and `publish`.
- **The parent project must exclude the nested folder.** A `.csproj` compiles `**/*.cs` by
  default, so the library pulled in the nested test project's source and failed to build.
  `<Compile Remove="tests/**" />` in the parent fixed it. Every project that has a `tests/`
  folder needs that line, which this ADR did not say.
- **By default a project is named after its `.csproj` file**, dots included
  (`CheckoutApi.Tests`), which is not the kebab-case name the Layout section requires. **An
  explicit `"name"` in the project's `project.json` overrides it**: a third scratch run named
  the projects `checkout-api` and `checkout-api-tests` while the files stayed
  `CheckoutApi.csproj` and `CheckoutApi.Tests.csproj`. The graph nodes, the edge between them
  and the roots all used the kebab-case names, and `nx build checkout-api` and
  `nx test checkout-api-tests` built and ran the PascalCase projects. So the Layout section
  stands: kebab-case Nx name, PascalCase `.csproj` and assembly name, with the `project.json`
  carrying an explicit `name` as well as the three tags.
- **Unverified item 5 shows up as an ordinary graph edge.** A test project tagged
  `type:testing` referencing the app tagged `type:app` is a normal dependency. ADR 0004 forbids
  it with `notDependOnLibsWithTags`, and the boundary check built under #195 enforces that
  clause for .NET, on direct references only, so such a project fails the check as it fails
  ESLint for TypeScript.
- **Item 5's decision: try the thin host first.** The matrix stays as it is. Keep the host
  project thin and have integration tests reference the library that holds the logic, not the
  app. The walking skeleton tests whether that is enough. Whether integration tests that boot
  the host can avoid referencing it is not yet verified.
- **The fallback, if it is not enough, is more than one row.** Nx enforces every row that
  applies to a project, and rows only add restrictions, so a combo row cannot exempt backend
  tests from the base `type:testing` row. The exemption means taking the `type:app` ban off the
  `type:testing` row and adding combo rows (`type:testing` with each of `platform:frontend`,
  `platform:shared` and `platform:tools`) that ban `type:app` for those platforms. That is an amendment
  to ADR 0004.

### Still unverified

- **Items 4 and 5** (OpenAPI client generation; whether the thin host is enough for
  integration tests) are not settled. The second run shows only that item 5's edge exists and
  that the check enforces the ban on it.

### Effect on the decision

None. The DIY check stands, and the fallback in issue #195 (compiler-enforced layering only)
is not needed. #195 builds the check over the `@nx/dotnet` graph, using the `technologies`
metadata to select .NET projects, applying every row of ADR 0004's matrix, whatever its tag
axis, including `notDependOnLibsWithTags` on direct references. ADR 0019 records how the check
runs and where its rules come from, with the alternatives considered.

## Amendment (2026-10-27): what the first .NET project showed

- Status: accepted
- Deciders: djmcgrath
- Implemented by: issue #229 (`apps/gamers-source/api`, `libs/gaming-collection/api`)

The first project checks the items of "Unverified until the first .NET project exists" and the
settings #197 added without exercising them. A change from the earlier wording is marked.

### Items 0 to 6

- **Item 0.** `@nx/dotnet` 23.1.1 is installed and registered in `nx.json`. It adds `build`,
  `build:release`, `restore`, `clean`, `watch`, `publish` and `run`, plus `test` on a test
  project. It has no project generators, so `dotnet new` stands.
- **Item 1, tags.** Confirmed on the real layout: tags and `name` in the `project.json` beside the
  `.csproj` reach the project. The `.nx` graph names the projects `gamers-source-api`,
  `gaming-collection-api` and `gaming-collection-api-tests`.
- **Item 2, edges.** Confirmed: a `ProjectReference` is an edge, and `check-boundaries` failed in
  a manual run on a forbidden one (`type:testing` to `type:app`, not kept as a test) and passes on an allowed one.
- **Item 3, the boundary check.** Confirmed on the real graph, including the `domain:*` wildcard: the
  app (`domain:gamers-source`) references a lib of `domain:gaming-collection`, and the check passes.
  Unit tests cover the wildcard as well.
- **Item 4, OpenAPI client.** Still unverified. The template maps an OpenAPI endpoint in
  development, which was not exercised, and nothing generates a client from it.
- **Item 5, the thin host.** Held for unit-level tests (ADR 0004, 2026-10-27 amendment). Tests that
  boot the host are unverified. **A tests project must cover code it references, so each tested
  project needs logic in a lib**: with no code to instrument, coverlet reports 0% and the 80% gate
  fails.
- **Item 6, .NET 10.** The plugin, the SDK pin and `net10.0` build, test and run together.

### #197 settings

- **`actions/setup-dotnet`** reads the SDK from `global.json` in the workflow. That the runners
  resolve it is unverified until the first CI run of this change. CI also runs `dotnet restore
Platform.slnx`, because the `build` and `test` targets use `--no-restore`.
- **`dotnet format --verify-no-changes`** is the inferred, cached `format-check` target of every
  .NET project (issue #236), so `nx affected` narrows it to changed projects. `.editorconfig`,
  `global.json` and `Directory.Build.props` are inputs, so a change to one re-runs every project.
  The inferred `format` target rewrites files, is not cached, and runs from the root `format` and
  `affected:format` scripts. On real code the check caught the template's CRLF line endings, which
  `.editorconfig` rejects.
- **Rule severities.** With warnings as errors, the template's code failed `CA1852` (seal the
  type) and `IDE0040` (accessibility modifiers), so the scaffold needs those fixes. `CA1707`
  rejected `Subject_Behaviour` test names, so `.editorconfig` turns it off under `tests/`.
- **Package versions.** `Microsoft.NET.Test.Sdk` 17.14.1, `xunit` 2.9.3,
  `xunit.runner.visualstudio` 3.1.4 and `coverlet.msbuild` 6.0.4 restore and run on .NET 10. The
  template's `Microsoft.AspNetCore.OpenApi` 10.0.2 pulls in `Microsoft.OpenApi` 2.0.0, which has a
  known high-severity advisory, and restore fails on it under warnings as errors (`NU1903`);
  10.0.14 does not.
- **The 80% gate.** With `CI` set, an under-covered change (1 of 4 methods, 25%) fails the test
  target with "The minimum line coverage is below the specified 80", and without it the same run
  passes. The real tests project passes at 100%. Reports are written to `coverage/{projectRoot}`.
- **Duplicate package references.** `dotnet new xunit` lists packages that `Directory.Build.props`
  already adds, and the duplicates fail restore (`NU1504`). The scaffolded `.csproj` must drop its
  own `PackageReference` and `Using` items.

## Amendment (2026-11-13): the generated contract lives in `type:types`, not `type:models`

- Status: accepted
- Deciders: djmcgrath
- Implemented by: issue #350; see ADR 0004's amendment of the same date

ADR 0004's 2026-11-13 amendment removes `type:models`. This ADR chose a code-first contract: ASP.NET
Core emits an OpenAPI document and a TypeScript lib generated from it is the frontend's contract. That
choice stands. Only where the generated output lives changes.

- **The generated types go in an existing `type:types` lib**, not a lib of their own. They are
  derived output, never hand-edited, and ADR 0004 bans the lib from importing `@angular/common/http`.
- **A generated file carries the suffix `.contracts.ts`** (for example `orders.contracts.ts`). The
  suffix is the only marker that separates generated code from hand-written code in a `type:types`
  lib, so do not hand-edit a `*.contracts.ts` file and do not give a hand-written file that suffix.
- **The generator emits types only.** A runtime client, if one is wanted, goes in `type:data-access`.
  The generator itself is not chosen here; this amendment constrains its output, not its identity.
- **"A generated TypeScript client lib" in the sections above now reads as "a generated contract
  types lib".** The context, considered options and consequences that name `type:models` record the
  decision as it was made and are not rewritten.

## Amendment (2026-11-25): generated contracts live in a `generated` folder (#390)

- Status: accepted
- Deciders: djmcgrath
- Implemented by: ADR 0022

ADR 0022 retires the `.contracts` suffix, which the 2026-11-13 amendment made the marker for
generated code. Where the generated types go (an existing `type:types` lib) does not change.

### Decision

- **Generated contract types go in `src/lib/generated/` of the `type:types` lib**, in files named for
  their content (`orders.ts`). The folder replaces the suffix as the marker: do not hand-edit a file
  in it, and do not put a hand-written file there.
- **Everything else in the 2026-11-13 amendment stands**: types only, no runtime client, and the
  generator itself is still not chosen.

## Amendment (2026-12-20): a generator scaffolds backend libraries (#219)

- Status: accepted
- Deciders: djmcgrath
- Implemented by: issue #219; applies ADRs 0004, 0009 and 0010

"Scaffolding is `dotnet new`, not an Nx generator" left every new project four hand-made steps: the
`project.json`, three tags, the placement and name, and the solution entry. A missed one makes a
project invisible to the workspace's checks or judged wrongly by the boundary check (ADR 0019).

### Decision

- **A backend library is scaffolded by `@cybertecpty/dotnet-plugin:dotnet-lib`**, which takes a
  `type` (`api`, `infra`, `services` or `utils`), a `domain`, an optional `group` and an optional
  `app` (ADR 0023). Placement and the
  kebab-case name are derived as ADRs 0009 and 0010 say; the tags come from the options, never
  from the `.csproj` (ADR 0004).
- **The generator writes the `.csproj` from a template and uses the .NET CLI only to register the
  project** (`dotnet sln Platform.slnx add`). `dotnet new classlib` was the first plan, and was
  dropped: its output needs rewriting (the duplicate package references and `Using` items, the
  `Class1.cs`, the CRLF line endings, a target framework `Directory.Build.props` already sets),
  and a CLI that writes straight to disk cannot be unit-tested in a virtual tree.
- **The `.csproj` does not exclude the nested `tests/` folder.** `Directory.Build.props` already
  excludes `tests/**` from every project's compile glob, so a test project nested later builds
  without a per-project entry.
- **A second run for the same project fails**, through `addProjectConfiguration`, before anything
  is written.
- **Not covered**: an ASP.NET Core app and a .NET test project. They stay `dotnet new` until a
  generator for each is filed.
  `type:types` is not offered either: ADR 0004 defines it as type-only exports with no runtime, which
  a class library does not fit. `type:utils` is, because the `api`, `services` and `infra` rows of
  ADR 0004's matrix allow it.

## Amendment (2026-12-23): generated contracts are not committed (#518)

- Status: accepted
- Deciders: djmcgrath
- Implemented by: issue #518

The earlier sections assume the generated types are committed: a regeneration "shows up in a diff",
and generation has to be "run and committed", with a CI no-op check as the likely enforcement. This
amendment replaces that, and the "existing `type:types` lib" of the 2026-11-13 and 2026-11-25
amendments.

### Decision

- **The generated types are not committed.** A cached Nx target, `dto-types`, builds the API and
  writes `src/lib/generated/`, which git, Prettier and ESLint ignore. Frontend tasks depend on it.
- **Each domain with a contract has its own `type:types` lib**, starting with
  `libs/gaming-collection/types`, fed by an OpenAPI document that holds only that domain's endpoints.
  A shared lib would mark every consumer of it affected by any API change.
- **The generator is `openapi-typescript`.** It lints the document first (`redocly.yaml`), so an
  endpoint with no success response fails generation and does not silently yield no type.
- **JSON numbers are strict.** By default the document describes a number as integer or string.
  The API rejects a number sent as a string.
- **Every .NET `build` restores first** (`targetDefaults` in `nx.json`), so a fresh clone or a
  deploy needs no separate `dotnet restore` to build the frontend.

### How the types lib sits in the graph

- **It depends implicitly on the backend libs, not on the API app.** An implicit dependency is a graph
  edge that the boundary rule follows, and a `type:testing` lib may not reach a `type:app` project
  even indirectly. The app's C# files are inputs of `dto-types` instead.
- **The `dto-types` target is written out in the lib's `project.json`, not inferred.** A plugin for
  it (#519) needed an opt-in file and had to find the host app by parsing project files, although an
  app-owned lib's path already names its app. The `dto-types` generator writes the target instead
  (#520), and `dotnet-lib` runs it.
- **Consumer tasks list the generated files as inputs** (`dependentTasksOutputFiles`), because
  gitignored files are not otherwise part of a task's hash.
- The "existing `type:types` lib" of ADR 0004's 2026-11-13 amendment is replaced too.

### Why not committed

There is no copy to go stale, so there is no drift check to maintain and nothing to regenerate after
a merge conflict.

The alternative was to commit the output and have CI fail when regenerating it changes anything.
That also keeps stale types off `develop`. Choosing not to commit gives up:

- type changes in PR review (the C# DTO change is what gets reviewed);
- a clone or worktree that works in the editor before a task has run;
- building the frontend without the .NET SDK.

## Amendment (2026-12-23): the `gaming-collection` libs are app-owned

- Status: accepted
- Deciders: djmcgrath
- Implemented by: ADR 0023's 2026-12-23 amendment (#529)

The `gaming-collection` `api` and `types` libs are in `apps/gamers-source/gaming-collection/`, not
`libs/gaming-collection/`, because only Gamer's Source uses them. Earlier sections keep the old
paths for the record.

## Amendment (2026-12-28): generated types libs are `platform:shared`

- Status: accepted
- Deciders: djmcgrath
- Implemented by: the `dotnet-lib` generator and `gaming-collection-types`

A generated types lib is tagged `platform:shared`, not `platform:frontend`. It holds only types,
so any platform can import it. This replaces the `platform:frontend` tag in the earlier sections
and in ADR 0004's description of the generated client lib.

As for every `platform:shared` lib, its `tsconfig.lib.json` loads no `node` types. An app with no
frontend project can now own one.

## Amendment (2026-12-29): hosts keep their `api` wiring in `{App}Endpoints.cs`

- Status: accepted
- Deciders: djmcgrath
- Implemented by: the `dotnet-lib` generator and `gamers-source-api` (#520); [`dotnet-api-app.md`](../agents/dotnet-api-app.md)
  (#417) lists what a new API app must provide

An API app registers its domains' OpenAPI documents and maps its `api` libs' endpoints in
`{App}Endpoints.cs`, where `{App}` is the app's name in PascalCase. `Program.cs` calls its
`Add{App}Documents` and `Map{App}Endpoints` methods. `dotnet-lib` inserts a new `api` lib's lines
above the `// dotnet-lib:` marker comments, and fails when the file or a marker is missing.

Editing `Program.cs` was rejected: each app arranges it differently. Printing the steps was
rejected: a skipped step fails later, without saying what is missing.
