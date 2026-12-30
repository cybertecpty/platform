# 9. Lib physical layout — domain-first folders, subdomains, and derived names

- Status: accepted
- Date: 2026-09-04
- Deciders: djmcgrath
- Implemented by: path/name/tag derivation functions in `nx-utils` (`tools/nx/utils`),
  imported directly by whichever plugin's generator(s) need to scaffold a project under
  this layout (see the 2026-09-15 amendment). Still planned: generated `depConstraints`
  rows for product domains in `eslint.config.mjs` (extends ADR 0004) — see the
  2026-10-14 amendment, which replaces the originally planned `workspaceDomains` map in
  `nx.json`

## Context and problem statement

ADR 0004 defined the three-axis tag system (`platform:`, `type:`, `domain:`) and the
dependency-constraint matrix, but deliberately left physical layout and project naming
out of scope — at the time, "no product domains exist yet." This workspace is about to
host genuinely unrelated products (for example, a game-collecting app and an ecommerce
app), and every new lib now needs an answer to two mechanical questions before it can be
scaffolded: where does its source live, and what is it called. Answered ad hoc per lib,
these drift immediately — inconsistent nesting, inconsistent naming, no single
derivation a generator or a human can rely on, and no path from a project's tags back to
where it should sit.

`tools/` already has a working, simpler convention (`tools/<group>/<type>`, name
`<group>-<type>`, e.g. `tools/git/utils` → `git-utils`) that predates this ADR. It is
explicitly out of scope here — tools projects don't carry a `domain:` tag and aren't
expected to need one.

## Decision drivers

- One deterministic layout: given a project's tags (or a folder path), there is exactly
  one place it lives and one name it has.
- A domain's whole vertical slice (frontend, backend, and shared parts) should stay
  colocated — not fragmented across a top-level `platform:` split.
- Singleton libs (a domain's one `api` and one `infra` lib) shouldn't need an
  invented, meaningless group segment.
- Product domains that need internal sub-areas (e.g. `billing/checkout` vs
  `billing/invoices`) should be able to express that without paying for full
  peer-to-peer isolation on every sub-area.
- Tags must be derivable from the path without parsing an ambiguous flat string — domain
  names, subdomain names, and lib names are all themselves multi-word/kebab.
- Don't disturb the working `tools/` convention.

## Considered options

1. `libs/<domain>/<type>/<group>` — type as the second segment, group last.
2. `libs/<domain>/<platform>/<type>-<group>` — platform as an explicit folder tier.
3. `libs/<domain>[/<subdomain>...]/[<group>/]<type>` — domain path (with optional
   subdomains) first, optional group, type last. **(chosen)**
4. No convention — decide per lib.
5. Same as 3, but always derive `<group>` from `<domain>[/<subdomain>...]` + `<type>` —
   no explicit `<group>` segment at all.

Option 1 groups by architectural layer instead of by product area, which was the whole
point of a domain-first layout; a domain's related libs (`feature`, `data-access`,
`api`, `services` for one area) end up scattered across type folders. Option 2 forces
every domain's tree to fork into `frontend/` / `backend/` / `iso/` subtrees, which
fragments a domain's vertical slice the same way and adds a folder tier that's largely
redundant for the eleven `type:` values `platform:` already pins. Option 4 is the status
quo ADR 0004 already flagged as a risk (mis-tagging, inconsistent nesting). Option 5 was
tempting — one less concept — but `type:feature`, `type:ui`, `type:data-access`,
`type:api`, and `type:services` are typically **many-per-domain**, not one; banning
`<group>` would force a subdomain (and a `workspaceDomains` entry) for every such lib
just to disambiguate it from its siblings, turning "subdomain" from an occasional
business boundary into a mandatory per-lib label and diluting what the `domain:` axis
means.

## Decision outcome

Chosen option: **3**.

### Physical layout

```
libs/<domain>[/<subdomain>...]/[<group>/]<type>
```

- **`<domain>`** — a top-level product/area (`game-collector`, `billing`, `shared`).
  Required.
- **`<subdomain>`** — zero or more additional path segments under the domain
  (`billing/checkout`). Optional. `/` is the only hierarchy separator — `-` is reserved
  for joining words within one segment (`game-collector`, `collection-browser`), so a
  `--domain` value like `billing/checkout` is unambiguous to parse, while
  `game-collector-checkout` would not be.
- **`<group>`** — an optional label for a lib within its (sub)domain
  (`collection-browser`, `orchestration`). A group is **cosmetic only** — unlike a
  subdomain, it carries no tag and no enforcement. Set with `--group` (which may nest, see
  the 2026-12-18 amendment); distinct from `--name` (below).
- **`<type>`** — always the last segment, one of ADR 0004's closed `type:` values.

Examples:

```
libs/shared/design-system/ui                       domain=shared                          group=design-system        type=ui          → design-system-ui [^1]
libs/game-collector/api                             domain=game-collector                  (no group)                 type=api         → game-collector-api
libs/game-collector/collection-browser/feature      domain=game-collector                  group=collection-browser   type=feature     → game-collector-collection-browser-feature
libs/billing/checkout/data-access                   domain=billing  subdomain=checkout     (no group)                 type=data-access → billing-checkout-data-access
libs/billing/checkout/orchestration/services        domain=billing  subdomain=checkout     group=orchestration        type=services    → billing-checkout-orchestration-services
libs/billing/invoices/api                           domain=billing  subdomain=invoices     (no group)                 type=api         → billing-invoices-api
```

[^1]:
    The `shared` domain drops from the _name_ here, though not from the directory —
    see the 2026-09-19 amendment below.

### Group derivation vs. `--name`

_Narrowed to the `shared` domain by the 2026-12-29 amendment below._

`<group>` stays, but it is **expected, not merely optional** — whether to supply it
depends on how many libs of that type a domain will genuinely have, not on convenience:

| typically **one** per domain — `<group>` omittable | typically **several** per domain — `<group>` expected                 |
| -------------------------------------------------- | --------------------------------------------------------------------- |
| `infra`, `core` (one per app)                      | `feature`, `ui`, `data-access`, `api`, `services`, `utils`, `testing` |

For the right-hand column, supply `--group` on the very first lib. Treating omission as
the default for these types just defers the rename to whenever the second lib of that
type shows up — which, for `feature` in particular, is expected from the start.

`--group` and `--name` are two separate flags answering two different questions, and are
never resolved from the same input:

- **`--group`** feeds the derivation formula. Given, it's a path segment (`<group>/<type>`; nestable, see the 2026-12-18 amendment)
  composed into the project name (`<domain>[-<subdomain>]-<group>-<type>`); omitted, the
  path and name collapse to `<domain>[-<subdomain>...]-<type>`.
- **`--name`** is Nx's own literal-override flag, passed straight through to the
  underlying `@nx/*:library` generator unchanged. Given, it replaces the _derived name
  outright_ — `--group` and the formula are bypassed entirely for naming purposes — but
  it does **not** change _where the lib lives_: the directory still follows
  `--domain`/`--subdomain`/`--group`/`--type` exactly as it would without `--name`. Use
  it to register a lib under an arbitrary name (e.g. preserving an existing project's
  name while relocating it into this convention) without otherwise touching placement.
- **The wrapper generator exposes no `--directory` passthrough.** Unlike `--name`,
  directory placement isn't cosmetic — it's what the domain registry parses to derive
  `platform:`/`type:`/`domain:` tags in the first place (see "Domain registry"). A raw
  directory override would let a lib's physical location diverge from what its
  `--domain`/`--subdomain`/`--group`/`--type` inputs say, breaking the ADR's core
  guarantee that location determines tags — exactly the mis-tagging risk this ADR and
  ADR 0004 exist to close. A lib that genuinely can't be expressed by the grammar is
  opting out of this convention, not using an escape hatch within it: create it with the
  underlying `@nx/angular:library` / `@nx/js:library` / `@nx/nest:library` generator
  directly and set its tags by hand, bypassing the wrapper entirely.
- Nx's own duplicate-project-name check is the backstop either way — a collision fails
  generation rather than silently overwriting.
- `<group>` carries no tag and no enforcement — that is what separates it from a
  subdomain (below). Don't reach for it as a substitute for genuine isolation; a grouped
  lib that needs to be walled off from its siblings should be a subdomain instead.
- **Migration cost, reduced but not eliminated:** a domain-singleton lib created without
  a group still has to be renamed if a second lib of that type shows up later. Use
  `nx g @nx/workspace:move` (`docs/agents/conventions.md` §11) rather than `git mv`.

### Scope on the polymorphic types

`type:utils`, `type:testing`, and `type:types` are the three `type:` values where
`platform:` isn't implied by the type (see the ADR 0004 amendment below) — a `utils` lib
can be `platform:frontend`, `platform:backend`, or `platform:shared`, and nothing else about the
type says which. Considered encoding a platform hint into `<group>` (a `frontend-` /
`backend-` prefix) so it would be visible from the path. Rejected:
`@nx/enforce-module-boundaries` already enforces the real constraint off the `platform:`
tag, independent of what a lib is named — a mis-scoped import fails `nx lint` regardless
of naming. A naming convention would only have bought path-level readability, at the
cost of a second name/tag invariant to keep in sync (a generator special case, plus a CI
conformance check to catch a hand-edited `project.json`). Not worth it: `platform:` for
these three types lives in the tag alone, exactly like the other eleven types. Check it
with `nx show project <project-name>` or the Nx graph when it isn't obvious from context.

### Subdomains: tag semantics

_The glob row below is superseded by the first 2026-12-29 amendment below, and the hyphenated tag
form by the second._

A subdomain **is** part of the `domain:` axis, not cosmetic grouping — that distinction
is what separates it from `<group>`. It gets a compound, flattened tag:
`domain:<domain>-<subdomain>` (e.g. `domain:billing-checkout`).

This extends ADR 0004's constraint matrix with one **family-scoped, glob-matched** row
per top-level domain that has subdomains, instead of one row per subdomain:

```js
{
  sourceTag: 'domain:billing*',
  onlyDependOnLibsWithTags: ['domain:billing*', 'domain:shared']
}
```

This isolates the `billing` family from every other domain, but **does not** isolate
`billing-checkout` from `billing-invoices` — siblings and the parent domain may freely
depend on each other. That is a deliberate, looser default: a subdomain is an
organizational split within one team's area, not a hard product boundary. A subdomain
that later needs peer isolation gets its own explicit constraint row, or graduates to a
top-level domain.

### Domain registry

> **Superseded by the 2026-10-14 amendment below** — no `workspaceDomains` map is
> introduced; domains are collected from project tags instead. Kept for the record.

`nx.json` gains a `workspaceDomains` map — the machine-readable companion to ADR 0004's
"each domain is added by its own ADR":

```jsonc
"workspaceDomains": {
  "shared": {},
  "game-collector": {},
  "billing": { "subdomains": ["checkout", "invoices"] }
}
```

The wrapper generator (and any other tooling that needs to go from a path to
`platform:`/`type:`/`domain:` tags) parses right-to-left: the last segment is always
`type` (closed set), and the longest registered domain/subdomain prefix is matched
against this map — whatever's left between the domain path and the type is `<group>`.
Without the registry, a path like `libs/game-collector/collection-browser/feature` is
ambiguous purely from string shape (is `collection-browser` a subdomain or a group?).

### `tools/`: same grammar, no domain axis

`tools/[<group>/]<type>` is the same grammar as `libs/` with the domain/subdomain axis
removed — not a separate convention: `tools/git/utils` → `git-utils`,
`tools/nx/plugin` → `nx-plugin`. The same `<group>` guidance applies (omittable for a
genuine type-singleton, expected once a second lib of that type exists) — in practice
every current tools project already supplies one, since without a domain segment a bare
`tools/<type>` folder has nothing to anchor it. Tools projects carry `platform:tools`, not
a `domain:` tag, so they need no `workspaceDomains` entry.

### Amendment to ADR 0004

- Drops the "isomorphic" claim from `type:utils`'s description. Framework-bound
  (`platform:frontend` / `platform:backend`) util libs are legitimate — an Angular-only
  `takeUntilDestroyed` wrapper or a Nest-only `ExecutionContext` helper is still
  `type:utils`, just not `platform:shared`. `type:utils` spans all three platforms, the same
  as `type:testing`.
- Adds compound subdomain tags (`domain:<domain>-<subdomain>`) and family-scoped glob
  constraint rows as a supported shape of the `domain:` axis, alongside the existing
  flat `domain:<product>` form.
  _Both the hyphenated tag form and the glob rows are superseded by the 2026-12-29 amendments below._

## Consequences

### Positive

- One deterministic layout and naming rule; a lib's location fully determines its
  `domain:`/`type:` tags (and, for the eleven non-polymorphic `type:` values, its
  `platform:` too).
- Singleton domain libs need no invented group (`billing-checkout-api`, not
  `billing-checkout-core-api`).
- A domain's whole vertical slice stays colocated under one folder.
- Subdomains give a team a lighter, family-scoped isolation option without paying for
  full peer-to-peer domain constraints on every sub-area.
- `workspaceDomains` gives generators — and future audit tooling — one source of truth
  instead of inferring convention from existing folders.

### Negative / risks

- Adding a `<group>` to a lib that started without one is a rename + import-specifier
  churn (mitigated by `nx g @nx/workspace:move`, but still a diff).
- Subdomain isolation is family-scoped, not sibling-scoped, by default —
  `billing-checkout` and `billing-invoices` can import each other freely. A team that
  wants sibling isolation must add an explicit row per subdomain (verbose) or graduate
  the subdomain to a full top-level domain.
- `platform:` has no representation in the path for the three platform-polymorphic types
  (`type:utils`, `type:testing`, `type:types`) — a frontend-only
  `libs/shared/rxjs/utils`-style lib is distinguishable only by its tag, not its
  location. **Accepted deliberately** (see "Scope on the polymorphic types" above) —
  `@nx/enforce-module-boundaries` enforces off the tag regardless, so this is a
  readability trade-off, not a gap in the boundary.
- `workspaceDomains` is a second place — besides the ADR trail and the tags themselves —
  that must stay in sync with reality; nothing enforces that yet beyond the generator
  reading it.
- Adds a wrapper generator that must track `@nx/angular:library` / `@nx/js:library` /
  `@nx/nest:library` as those evolve.

## More information

- ADR 0004 (`nx-module-boundaries`) — the tag system and constraint matrix this ADR
  extends.
- ADR 0005 (`application-frameworks`) — Angular / NestJS, the frameworks whose libs this
  layout organizes.
- `docs/agents/conventions.md` §11 — `nx g @nx/workspace:move` for relocating a project.

## Amendment (2026-09-15): derivation logic lives in `nx-utils`, consumed directly by each plugin's own generators

- Status: accepted
- Deciders: djmcgrath
- Implemented by (planned): path/name derivation, the `workspaceDomains` parse, and tag
  computation as exported functions in `tools/nx/utils`, imported directly by whichever
  plugin project's generator needs to scaffold a project under this layout

As originally written, this ADR's "Implemented by" line described a single workspace
generator — living in `nx-plugin` — that both derives the ADR 0009 layout (path, name,
tags) from `--domain`/`--subdomain`/`--group`/`--type` (or the reverse, from a path) and
performs the scaffolding by dispatching to `@nx/angular:library` / `@nx/js:library` /
`@nx/nest:library`. This amendment removes that single generator: there is no
ADR-0009-owned wrapper, and no requirement that library scaffolding be funneled through
`nx-plugin` specifically.

### Decision

- **Derivation and validation are pure functions in `nx-utils`.** Given
  `--domain`/`--subdomain`/`--group`/`--type`, compute the project path, derived name,
  and `platform:`/`type:`/`domain:` tags; given a path, parse it against `workspaceDomains`
  (right-to-left: `type` last, longest registered domain/subdomain prefix, remainder is
  `group`) into the same. No Nx `Tree` access, no calls to other generators — plain
  functions, testable the same way as `release-pr.utils` and `git-utils` already are in
  this workspace.
- **No single wrapper generator.** Any generator, in any `type:plugin` project —
  `nx-plugin`, `release-plugin`, `node-plugin`, or a future plugin scaffolded via
  `nx-gen` — that needs to create a project under the ADR 0009 layout imports these
  functions directly from `nx-utils`, and is itself responsible for delegating to
  whichever underlying `@nx/*:library` generator it needs and writing the computed tags
  into the generated `project.json`. This ADR does not require a central lib-creation
  entry point that every such generator must go through.
- **No change to ADR 0004 module boundaries.** `type:plugin` is already permitted to
  depend on `type:utils` (`eslint.config.mjs`), so any plugin's generator importing from
  `nx-utils` needs no new `depConstraints` row, regardless of which plugin it lives in.

### Rationale

- Matches the pure/impure split this workspace already committed to elsewhere
  (`release-pr.utils`, `git-utils`), and keeps that split generic — `nx-utils` is a
  shared, framework-agnostic convention library, not something scoped to one plugin's
  generator.
- Avoids inventing a mandatory choke point. Nothing about the ADR 0009 layout rule
  requires that every library be created through one entry point; plugins already
  scaffold their own purpose-built generators (via `nx-gen`), and each is free to
  consume `nx-utils` for layout/tag correctness independently.
- Closes part of a gap this ADR already flagged under "Negative / risks": nothing
  enforces `workspaceDomains`/tag consistency "beyond the generator reading it." Pure,
  exported functions in `nx-utils` remain reusable by other tooling — a CI conformance
  check (in the shape of `audit-drift`), a lint rule, or a future audit script — to
  validate that an existing project's path matches its tags, independent of which (if
  any) generator created it.
- Easier to reach the ADR 0007 80%-coverage floor: pure derivation/parsing logic is
  cheap to hit full branch coverage on in isolation, versus asserting it jointly with a
  specific generator's `Tree` side effects.

### Consequences

- No new dependency edge beyond generator → `nx-utils`, already allowed by existing
  `depConstraints`.
- Removes the implicit assumption that `nx-plugin` is "the" home for ADR 0009
  enforcement — it is one of potentially several plugins whose generators may consume
  `nx-utils`, not a required intermediary.
- Each generator that consumes `nx-utils` narrows its own tests to option-parsing and
  delegation (mocking/spying the underlying `@nx/*:library` generator and the `nx-utils`
  calls), while the derivation/validation logic gets one shared, focused spec file in
  `nx-utils` rather than being re-tested per generator.
- Which plugin(s) actually build a library-scaffolding generator first is left open —
  this ADR no longer prescribes it, only the shared derivation logic those generators
  must use.

## Amendment (2026-09-19): the `shared` domain drops from the name once a group is present

- Status: accepted
- Deciders: djmcgrath
- Implemented by: `projectNameFromOpts` in `tools/nx/utils/src/lib/project-options.ts`

`shared-fs-utils` (the first grouped `shared`-domain library scaffolded since this ADR
landed) read as noisier than it needed to: `shared` stacked in front of an
already-specific group (`fs`) added a word without adding information — nothing in this
workspace is ambiguous about whether `fs-utils` is shared, since `platform:`/`domain:` tags
carry that, not the name. Domains with real product identity (`billing`, `game-collector`)
don't have this problem — the domain name itself is the information a reader needs
(`game-collector-collection-browser-feature`).

### Decision

- **`projectNameFromOpts` drops the `domain` segment from the derived name when, and
  only when, `domain` is the literal string `shared` **and** a `group` is also
  provided.** `libs/shared/fs/utils` → `fs-utils`, not `shared-fs-utils`.
- **A group-less `shared` project is unaffected.** `libs/shared/utils` and
  `libs/shared/types` keep their names (`shared-utils`, `shared-types`) exactly as
  before — the domain-singleton case has nothing to disambiguate, so `shared` still
  carries information there.
  _Superseded by the 2026-11-05 amendment below._
- **Directory placement does not change.** `projectDirFromOpts` still places a grouped
  `shared`-domain project under `libs/shared/<group>/<type>`, and its `domain:shared` tag
  is unaffected — both are derived from the path, not the name, per the 2026-09-15
  amendment above. This is the same kind of location/name divergence the base ADR
  already allows via `--name`, just automatic for this one domain instead of requiring
  an explicit override every time.
- **Narrow and literal on purpose.** This does not extend to a future `shared`
  subdomain (`domain:shared-<subdomain>` would still keep `shared` in the name) or to
  any other domain that might feel similarly generic — either would need its own
  decision, not an inferred generalization of this one.

### Rationale

- The whole point of a `<group>` is to be specific enough to stand on its own next to
  a `<type>` (`fs-utils`, `design-system-ui`) — for every other domain, prefixing it
  with the domain name adds real information (which product area). For `shared`
  specifically, "shared" is closer to `platform:`/`type:`'s job than `domain:`'s: it says
  "not product-specific," not "which thing." A reader scanning project names benefits
  more from `fs-utils` reading like a self-contained utility than from a domain label
  that's true of every sibling in `libs/shared/`.
- Keeping this exception literal to the domain string `shared` (not "any single-word
  domain," not "any domain the deciders find generic") avoids turning a specific,
  reviewable call into an ambiguous general rule a future generator author would have
  to interpret.

### Consequences

- **Positive:** shorter, less redundant names for the case this workspace already has
  the most of — cross-cutting, grouped `shared` utilities are exactly the `type:utils`/
  `type:testing` "many-per-domain" case ADR 0009 already expects `group` to be supplied
  for from the first library.
- **Negative / risk:** a grouped `shared` project's name no longer matches its directory
  path segment-for-segment, which `projectDirFromOpts`'s docstring used to guarantee
  ("the same options yield a directory and a name that agree") — now stated as the one
  documented exception instead. A human skimming just the project name (not the `nx
show project` output or the folder) could momentarily read `fs-utils` as a top-level
  `libs/fs-utils`-style project rather than `libs/shared/fs/utils`.
- **Negative / risk:** widens the name-collision surface described in the base ADR's
  "Nx's own duplicate-project-name check is the backstop" note — a grouped `shared`
  project's name (`<group>-<type>`) can now collide with a hypothetical future product
  domain's _ungrouped_ singleton of the same type (e.g. a domain literally named `fs`
  with an ungrouped `type:utils` lib would also want `fs-utils`). Caught at generation
  time by Nx's duplicate-name check, not silently — but it is a new way for `nx g
ts-lib`/equivalent to fail that didn't previously exist.
- No change to tag derivation, `workspaceDomains` parsing, or any `depConstraints` row —
  this amendment touches naming only.

## Amendment (2026-10-14): domains are collected from project tags — no `workspaceDomains` registry

- Status: accepted
- Deciders: djmcgrath
- Implemented by (planned): a `collectTags(prefix)` helper in `tools/nx/utils` and its use
  in `eslint.config.mjs` to generate the per-domain `depConstraints` rows; a conformance
  check that every collected `domain:` family has an ADR (see "Decision")

The base ADR's "Domain registry" proposed a hand-maintained `workspaceDomains` map in
`nx.json`. It was never built: only `shared` exists as a domain, and the 2026-09-15
amendment's `nx-utils` functions shipped without a `workspaceDomains` parse. The base ADR
already named the cost of that map — it is "a second place… that must stay in sync with
reality" with nothing enforcing it. This amendment removes the second place.

### Decision

_The family-scoped rows below are superseded by the 2026-12-29 amendment below._

- **No `workspaceDomains` map.** The `domain:` tags on projects are the only registry. A
  domain exists when at least one project carries its tag.
- **Collect, don't list.** A `collectTags(prefix)` helper in `nx-utils` reads every
  project's tags from the Nx project graph and returns the distinct tags starting with
  `prefix` (`domain:`). `eslint.config.mjs` spreads generated `depConstraints` rows from
  it: one family-scoped row per top-level product domain (the glob shape from
  "Subdomains: tag semantics"), each allowed to depend on its own family and
  `domain:shared`. `domain:shared`'s own row, the `type:` rows, and the `platform:` rows stay
  hand-written — they are fixed by ADR 0004, not discovered.
- **Path parsing resolves group vs. subdomain from the tag, not a registry.** The
  ambiguity the registry existed for (is `collection-browser` in
  `libs/game-collector/collection-browser/feature` a subdomain or a group?) is settled by
  the project's own `domain:` tag: the tag's flattened value (`billing-checkout`) names
  how many leading path segments are the domain path (`billing/checkout`). Parsing a path
  that has a tag is therefore: last segment is `type`, the segments whose `-`-joined form
  equals the `domain:` value are the domain path, the remainder is `group`. Generators
  never need to parse a path for a project that does not exist yet — they take
  `--domain` / `--subdomain` explicitly.
  _The hyphenated tag form this relies on is superseded by the second 2026-12-29 amendment below._
- **Keep ADR 0004's "a new domain needs its own ADR" gate, and enforce it separately.**
  Generating constraints from tags means a mistyped tag (`domain:biling`) would silently
  become a new domain with its own row. A conformance check in the shape of `audit-drift`
  must flag any collected `domain:` family (other than `shared`) that no ADR names. Until
  that check exists, a new `domain:` tag is reviewed by hand in the PR that introduces it.

### Rationale

- One source of truth. Tags already determine enforcement; deriving the constraint rows
  from them removes a list nobody would remember to update.
- The registry's one real job — disambiguating path segments — is done by the tag.
- Approach follows Roberto Heckers, ["Four dimensions of Nx
  tags"](https://www.heckerssoftware.com/blog/four-dimensions-of-nx-tags/): a small
  `collectTags` helper feeding generated `depConstraints`, with generators writing the
  tags so they stay correct.

### Consequences

- **Positive:** no registry to maintain; adding a domain is "scaffold a project with the
  new `--domain`" plus its ADR, with no config edit in `nx.json` or `eslint.config.mjs`.
- **Negative / risk:** the new-domain gate is no longer implicit in a config edit; it
  rests on review until the conformance check exists. A hand-edited, mistyped tag is a
  silent new domain (generated constraints fail closed against the real one, so a
  mis-tagged project gets a lint error when it imports across domains, but not before).
- **Negative / risk:** `eslint.config.mjs` now depends on the Nx project graph at lint
  time, so `collectTags` must be fast and tolerate an empty workspace; if the graph
  cannot be read it should fail loudly rather than emit zero domain rows.
- Supersedes the "Domain registry" section above and the `workspaceDomains` bullet under
  "Negative / risks". Tools projects are unaffected: they carry `platform:tools` and no
  `domain:` tag.

## Amendment (2026-11-05): the group-less `shared` libs drop `shared` from the name too

- Status: accepted
- Deciders: djmcgrath
- Implemented by (planned): `projectNameFromOpts` in `tools/nx/utils/src/lib/project-options.ts`,
  plus a one-off rename of the two affected projects (see "Migration")

The 2026-09-19 amendment dropped `shared` from the name of grouped `shared` projects and
deliberately kept it for the group-less two, `shared-utils` and `shared-types`. Five projects live
under `libs/shared`; two still start with `shared-`:

| Path                             | Project name         | Package name                |
| -------------------------------- | -------------------- | --------------------------- |
| `libs/shared/utils`              | `shared-utils`       | `@cybertecpty/shared-utils` |
| `libs/shared/types`              | `shared-types`       | `@cybertecpty/shared-types` |
| `libs/shared/fs/utils`           | `fs-utils`           | `@cybertecpty/fs-utils`     |
| `libs/shared/jest/testing`       | `jest-testing`       | none                        |
| `libs/shared/playwright/testing` | `playwright-testing` | none                        |

The result is inconsistent: a reader sees `fs-utils` and `jest-testing` beside `shared-utils` and
`shared-types`, and the 2026-09-19 rationale (that `shared` says "not product-specific", which
`platform:` and `domain:` already carry) applies equally to the group-less pair. This amendment
ends that exception. The maintainer confirmed on 2026-11-05 that the group-less names were meant to
drop `shared` too, that the package names follow, and that bare `utils` and `types` project names are
acceptable; this amendment is the record of that decision.

### Decision

- **`projectNameFromOpts` drops the `domain` segment whenever `domain` is the literal string
  `shared`, with or without a `group`.** `libs/shared/utils` becomes `utils` and
  `libs/shared/types` becomes `types`. The `Boolean(group)` condition goes.
- **The package names follow the project names** (`@cybertecpty/utils`, `@cybertecpty/types`).
  Every published or aliased package in this workspace is `@cybertecpty/{project-name}`
  (`fs-utils` is `@cybertecpty/fs-utils`), so renaming the project but not the package would
  break that invariant for these two.
- **Everything else from 2026-09-19 stands:** directory placement and tags are unchanged, and
  the exception stays literal to `shared` (no `shared` subdomains, no other domain).

### Options considered

1. **Status quo.** Keep `shared-utils` and `shared-types`. No churn, but the naming stays
   inconsistent and the 2026-09-19 reasoning is only half applied.
2. **Rename the projects, keep the package names.** Smaller diff (no import changes), but the
   project and package names diverge for these two, and the `@cybertecpty/{project-name}`
   invariant is lost.
3. **Drop `shared` everywhere (chosen).** One rule, no special case in
   `projectNameFromOpts`, names match the package names. Costs an import rewrite.

### Rationale

- One rule instead of a rule with a carve-out: `shared` never appears in a project name.
- A package name should say what it is. `@cybertecpty/utils` and `@cybertecpty/types` read as
  generic, but that is the same trade the 2026-09-19 amendment already accepted for `fs-utils`.

### Consequences

- **Positive:** consistent names across `libs/shared`; a simpler `projectNameFromOpts`.
- **Negative / risk:** bare `utils` and `types` project names are the most collision-prone names in
  the workspace. Any future ungrouped project of those types in another domain would derive
  `{domain}-utils`, so it does not collide, but a `tools/` project or hand-named project called
  `utils` or `types` would. Nx's duplicate-project-name check is still the backstop (it fails
  generation, nothing is overwritten). The related `tools/` versus grouped `shared` collision is
  tracked in issue #127 and is made slightly worse by this change.
- **Negative / risk:** a bare `@cybertecpty/types` import says less than
  `@cybertecpty/shared-types`, and `nx run-many -p utils` reads as ambiguous in docs.
- **Negative / risk:** a one-time rename touches `project.json`, `package.json`,
  `tsconfig.base.json` aliases and every import of the old package names (ten files today).
  Use `nx g @nx/workspace:move` (`docs/agents/conventions.md` §11) rather than `git mv`.

### Migration

Not part of this amendment. After it is accepted, in a separate change: drop the `Boolean(group)`
condition and update its spec and the docstring on `projectDirFromOpts`; rename the two projects
and packages; fix the aliases and imports; update the READMEs under `libs/shared/utils` and
`libs/shared/types`, `docs/agents/conventions.md`, `.claude/skills/nx-workspace/SKILL.md` and add a
pointer to this amendment in ADR 0007 and ADR 0019 (their history is not rewritten).

## Amendment (2026-11-14): the TypeScript generators never scaffold `platform:backend`, and frontend `utils`/`testing` are Angular libraries

- Status: accepted
- Deciders: djmcgrath
- Implemented by: the `ts-lib` generator in `tools/js/plugin` (issue #355) and the `ng-lib`
  generator in `tools/angular/plugin`

"Scope on the polymorphic types" says a `utils`, `testing` or `types` lib can be
`platform:frontend`, `platform:backend` or `platform:shared`, and ADR 0004's amendment gives
Nest-specific helpers as `platform:backend` examples. The backend is now .NET (ADR 0017), so
those examples are historical and the `platform` tag no longer maps onto a TypeScript lib.

### Decision

- **`ts-lib` rejects `platform:backend`.** `--platform` is `frontend`, `shared` or `tools`, in
  both the schema's enum and the `JsLibGeneratorOptions` type. A backend library is created with
  `dotnet new`. The `platform:backend` tag itself is unchanged: .NET projects still carry it.
- **`ts-lib` rejects a `platform:frontend` `utils` or `testing` lib.** A frontend lib of those
  types is framework-bound, so it comes from `nx g @cybertecpty/angular-plugin:ng-lib`. A
  `platform:frontend` `types` lib stays allowed, since a `types` lib holds no framework code.
- **`--platform` is a required option** of `ts-lib`, as `--type` already is.

### Consequences

- `ts-lib` scaffolds `utils` and `testing` only as `platform:shared` or `platform:tools`, and
  `types` for any of the three. No `depConstraints` row, tag value or path rule changes.
- The platform-polymorphic text above and in ADR 0004 is not rewritten; read its `backend`
  and Nest examples as describing .NET projects that these generators do not create.

## Amendment (2026-11-23): a shared `core` lib is allowed

- Status: accepted
- Deciders: djmcgrath
- Implemented by: ADR 0004's 2026-11-23 amendment; `angular-core` (`libs/shared/angular/core`)

The table row "`infra`, `core` (one per app)" describes an app's own core lib. ADR 0004 now also
allows a shared `type:core` lib for provider functions that every Angular app reuses, so `core` can
sit in the `shared` domain, as `angular-core` does. No directory, naming or tag rule here changes.

## Amendment (2026-11-28): a lib may be owned by one app

- Status: accepted
- Deciders: djmcgrath
- Implemented by: ADR 0023 (issue #405)

With `--app`, the lib's directory is `apps/<app>/<domain>[/<subdomain>...]/[<group>/]<type>`: the
layout above with `libs` replaced by `apps/<app>`. Name, import path and the other tags are derived
as before, and the lib also carries `app:<app>`. There is still no `--directory` passthrough.

## Amendment (2026-12-18): a group may nest

- Status: accepted
- Deciders: djmcgrath
- Implemented by: issue #448

`<group>` is one or more `/`-separated segments, each validated like any other path segment. The
layout becomes `libs/<domain>[/<subdomain>...]/[<group>[/<group>...]/]<type>`. Each segment is a
directory, and the segments joined with hyphens are the group's part of the project name:
`--domain=shared --group=angular/logging` with type `utils` is `libs/shared/angular/logging/utils`,
named `angular-logging-utils`, tagged `domain:shared`.

A group is still cosmetic: nesting adds no tag and no enforcement. The alternative, a subdomain
(`--domain=shared/angular`), changes the `domain:` tag and splits a family of libs across two domain
tags, which a nested group avoids.

`--group=angular/logging` and `--group=angular-logging` derive the same project name at different
paths. Nx rejects the duplicate name, so the collision is loud, not silent.

## Amendment (2026-12-18): the shared Angular libs split into subgroups

The shared `core` libs are now `angular-logging-core`, `angular-config-core` and
`angular-platform-core`, under `libs/shared/angular/{name}/core`. See ADR 0004's 2026-12-18 amendment.

## Amendment (2026-12-18): `fs-utils` moved to `node-fs-utils`

`libs/shared/fs/utils` (`fs-utils`, `@cybertecpty/fs-utils`) is now `libs/shared/node/fs/utils`
(`node-fs-utils`, `@cybertecpty/node-fs-utils`), grouped under `node` to show that it is Node-only.
Read `fs-utils` above as that lib. It keeps its `platform:backend` tag, which `ts-lib` cannot generate.

## Amendment (2026-12-21): shared .NET libs sit under a `dotnet` group

- Status: accepted
- Deciders: djmcgrath
- Implemented by: issue #471

A shared backend lib written in .NET goes under a `dotnet` group, the way shared Angular libs go under
`angular` and Node-only libs under `node`. `--domain=shared --group=dotnet/api` with type `utils` is
`libs/shared/dotnet/api/utils`, named `dotnet-api-utils`, tagged `domain:shared`, `platform:backend` and
`type:utils`. The runtime in the name tells a reader which language the lib is in, and `platform:backend`
alone does not, because a TypeScript backend lib carries the same tag.

The generator derives the assembly and root namespace from the project name in PascalCase, so this lib is
`DotnetApiUtils`. The generator has no option to set either one separately, so a different assembly name
needs a hand edit that the generator cannot reproduce.

## Amendment (2026-12-29): `--group` is for the `shared` domain only, and subdomains are listed

_The rejection of a subdomain with no row, the hand edit and listing rows by hand are superseded by
the 2026-12-29 amendment on rows built from tags, below._

- Status: accepted
- Deciders: djmcgrath
- Implemented by: issue #546

A group carries no tag, so two grouped `api` libs in one product domain shared a `domain:` tag, and
with it one OpenAPI document and one types lib.

### Considered options

For divisions of a product domain:

1. **Keep groups, and name the document and types lib after the group.** Rejected: the group would
   then carry meaning with no tag to enforce it.
2. **Divide a product domain into subdomains only.** **(chosen)**

For the family rule:

1. **A `domain:<domain>*` glob per domain.** Rejected: `domain:game*` also matches an unrelated
   `game-collector`, and so would `domain:game-*`.
2. **A listed family.** **(chosen)**

### Decision

- **`--group` is accepted only in the `shared` domain** (and by `tools/` projects, which have no
  domain). `ts-lib`, `ng-lib` and `dotnet-lib` reject it elsewhere (`assertGroupOnlyInSharedDomain`) and suggest `--domain=<domain>/<group>`. This
  replaces the base ADR's group guidance for product domains, including "supply `--group` on the
  very first lib" and the grouped product-domain examples.
- **A domain family is listed in `DEP_CONSTRAINTS`** with
  `domainFamilyRows('billing', 'checkout', 'invoices')`, which gives each member a row. A nested subdomain is listed with `/`, after its parent. It replaces the glob row under "Subdomains: tag semantics", and the
  generated glob rows the 2026-10-14 amendment planned. Generating the rows from tags would have to
  tell a subdomain tag from a longer domain name, which the tag alone cannot do.
- **Dependencies run from child to parent.** A member may depend on itself, the domains above it
  and `domain:shared`, never on a child or a sibling. What siblings share moves up to their parent,
  and a feature that combines siblings or unrelated domains belongs in the app, whose project has no
  `domain:` tag. Rows allowing the whole family both ways were rejected: they would isolate a
  family from outsiders but not its members from each other.
- **`ts-lib`, `ng-lib` and `dotnet-lib` reject a subdomain that has no row.** Without one, nothing on
  the `domain:` axis restricts its libs, and lint passes. They also reject one whose tag is another
  domain's (`gaming/collection` beside `gaming-collection`).
  _That second case cannot arise since the amendment below._
- **`shared` has no subdomains.** No row suits one: the `domain:shared` row would still apply to the
  `shared` domain, and no other domain could import the subdomain. Use a group.

### Consequences

- An app-owned lib (`--app`) is never grouped, since `--app` is rejected with the `shared` domain.
- Code that combines sibling subdomains sits in one app, so another app cannot reuse it.
- A new subdomain needs a hand edit of `dep-constraints-const.mts` before it can be generated.
- A subdomain added by hand, without a generator, is still unrestricted until its row exists.

## Amendment (2026-12-29): a subdomain's tag keeps the `/`

- Status: accepted
- Deciders: djmcgrath
- Implemented by: issue #552

A subdomain's tag joined its path with a hyphen, which domain names also use. `billing/checkout`
and a domain named `billing-checkout` both got `domain:billing-checkout`, so they shared one
boundary and nothing reported it.

### Decision

- **The `domain:` tag is the domain path as written**, such as `domain:billing/checkout`. A domain
  without subdomains is tagged as before. `domainFamilyRows` writes the same form. No subdomain
  existed, so no project was retagged.
- **Names stay hyphenated:** project names, import paths, OpenAPI document names and generated types
  file names. `dto-types` reads the tag and hyphenates it for the last two.

### Consequences

- The two spellings have separate boundary rows, and looking up one domain's projects no longer
  finds the other's.
- The hyphenated names can still be the same for two domains spelled alike.
- A tag now tells a subdomain from a longer domain name. Family rows are still listed by hand, as
  the amendment above decided. _The rows are now built from the tags: see below._

## Amendment (2026-12-29): domain rows are built from the project tags

- Status: accepted
- Deciders: djmcgrath
- Implemented by: issue #550

A new top-level domain could be generated with no `domain:` row, so nothing restricted its libs.
A new subdomain was rejected until its row was added by hand. Since a subdomain's tag keeps the
`/`, a domain's whole row can be read from its own tag.

### Considered options

1. **Fail until the row exists.** Rejected: a hand edit per new domain, with nothing to decide.
2. **The generators edit the rows in `dep-constraints-const.mts`.** Rejected: it takes a TypeScript
   parser and has to work around hand-written rows.
3. **The domains move to a JSON file the generators update.** Rejected: a second record of what the
   tags already say, which misses a tag added by hand.
4. **Build the rows from the project tags.** **(chosen)**

### Decision

- **Each product `domain:` tag gets a row** allowing itself, the domains above it and
  `domain:shared`. No domain or subdomain is listed anywhere. This replaces the listed family and
  the rejection of a subdomain with no row, in the amendment on `--group` and listed subdomains.
- **ESLint reads the tags from the project files** (`listProjectTags`): the project graph may not
  exist yet when ESLint loads its config. The .NET boundary check passes its source project's tags.
- **The generators only reject a subdomain of `shared`** (`assertSharedHasNoSubdomains`).
- **The planned check that every `domain:` family has an ADR is dropped** (2026-10-14 amendment).
  ADR 0004's 2026-10-27 amendment removed that requirement.

### Consequences

- A `domain:` tag added by hand has a row too. A hand-added `shared/x` tag is not rejected, and
  no other domain can import its libs.
- A long-running ESLint process, such as an editor's, picks up a new domain's row when restarted.
- A project whose tags are only inferred by an Nx plugin, outside its `project.json` and
  `package.json`, would have no domain row in ESLint.
