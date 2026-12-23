# 10. App physical layout — flat directory, explicit tags, exclusive naming

- Status: accepted (amended 2026-10-09: `type:e2e` placement; 2026-10-15: `--domain`
  validation against tag-collected domains; 2026-11-30: `core` and `api` folders, and the
  tag-selected release group)
- Date: 2026-09-04
- Deciders: djmcgrath
- Implemented by: the `type === 'app'` naming special case in `projectNameFromOpts`
  (`tools/nx/utils/src/lib/project-options.ts`), already shipped; `apps/cybertec-io/e2e`
  (2026-09-24, moved there 2026-10-09 — see the amendment) as the first `type:e2e` project under this ADR's placement/naming rule,
  hand-authored — the wrapper generator planned in ADR 0009 does not yet scaffold apps
  or e2e projects (see Negative/risks below, unchanged by this acceptance).

## Context and problem statement

ADR 0009 decided the physical layout and derived-naming formula for libs (and, by the
same grammar, `tools/`) — but scoped itself explicitly to those two, leaving `type:app`
(ADR 0004) unaddressed. Apps still need an answer to the same two mechanical questions
0009 asked for libs: where does an app's source live, and what is it called.

Naming turned out not to fit 0009's formula at all: an app doesn't have a `<type>`
segment worth deriving from (`type` is always `app`) or a natural `<group>` sibling to
disambiguate — it needs a name people recognize for branding, deployment, and app-store
purposes (`game-collector`, `game-collector-admin`), chosen outright rather than
composed. `projectNameFromOpts` already special-cases this: for `type: 'app'`, `name` is
required and returned exclusively, with `domain`/`group` ignored for naming purposes.
This ADR is the formal record of that decision and the two 0009 left open — directory
placement and how `domain:`/`platform:`/`type:` get assigned.

## Decision drivers

- Don't re-derive the name. The naming half is already decided and shipped
  (`projectNameFromOpts`'s `app` branch) — this ADR must not reopen it.
- An app's name is already independent of `domain`/`group` — deriving its _tags_ from a
  domain-shaped directory while its _name_ ignores that same directory would be an
  asymmetric model: part of the app's identity path-derived, part not, with no way to
  tell which from looking at the generator call.
- 0009's path-determines-tags guarantee exists to keep a lib's location and its tags from
  drifting apart. That guarantee only pays for itself when the path is _also_ the source
  of the name (so there's exactly one thing to keep in sync). Apps don't meet that
  precondition — the name is already an independent input — so reusing the same
  derive-from-path mechanism buys nothing here.
- Keep app scaffolding trivial: no registry lookup should be required to place a project
  whose name is already fully specified by the caller.
- `group` never carried a tag even for libs (ADR 0009: "cosmetic only"); for apps, which
  have no path segment for it to occupy either, it has nothing left to do at all.

## Considered options

1. **Flat `apps/<name>`; `domain`/`scope`/`type` passed as explicit tag values, not
   derived from the path.** **(chosen)**
2. Domain-nested `apps/<domain>/<name>`, but tags still set explicitly from flags
   (independent of placement) — colocates an app with its domain's libs, but duplicates
   the domain in two places (folder + flag) with nothing enforcing they agree, and buys
   none of 0009's derivation benefit since the tag isn't actually read from the path.
3. `apps/<domain>[/<subdomain>...]/<name>` with path-derived tags, reusing 0009's
   `workspaceDomains` registry and right-to-left parsing exactly as libs do. Rejected —
   this is the option originally drafted for this ADR; it recreates 0009's location↔tag
   coupling for a project type whose name deliberately never had that coupling, which is
   the asymmetry called out above. (The `workspaceDomains` registry was itself dropped
   by ADR 0009's 2026-10-14 amendment — see this ADR's 2026-10-15 amendment.)
4. No convention — decide per app. Rejected for the same reason 0009 rejected it for
   libs: it's the status-quo drift this whole effort exists to close.

## Decision outcome

Chosen option: **1**.

### Physical layout

```
apps/<name>
```

Flat — no domain or subdomain segment. `<name>` is exactly the value passed via `--name`
(the same value `projectNameFromOpts` already returns verbatim for `type: 'app'`).

Examples:

```
apps/game-collector             name=game-collector
apps/game-collector-admin       name=game-collector-admin
apps/checkout-api               name=checkout-api
```

### `domain:`/`platform:`/`type:` are explicit generator inputs, never derived from path

Unlike libs, an app's directory carries no information the generator parses back into
tags. `--domain`, `--platform`, and `--type` are passed directly to the generator and
stamped onto the project as `domain:<value>`, `platform:<value>`, `type:app` — useful for
`@nx/enforce-module-boundaries` (ADR 0004) exactly as they are for a lib, just supplied
outright instead of inferred. The generator may still validate `--domain` against
`workspaceDomains` (catching a typo'd domain the same way a lib's path-parse would), but
that's a validation nicety, not a derivation — the value still comes from the flag, not
from where the project lands on disk.

> **Superseded by the 2026-10-15 amendment below** — there is no `workspaceDomains`
> registry; `--domain` is validated against the domains collected from project tags.
> Kept for the record.

### `--group` has no effect for app projects

`--group` is accepted as part of `NxProjectOptions` generally (it's meaningful for libs
and `tools/`), but for `type: 'app'` it is ignored outright — it feeds neither the name
(already true; `projectNameFromOpts`'s app branch never reads it) nor a tag (it never
carried one) nor, under this decision, a directory segment. Passing `--group` to an app
generation call is a no-op.

### `type:e2e` follows its paired app

An e2e project sits beside the app it tests, in the same flat `apps/` directory, named
`<app-name>-e2e`:

```
apps/game-collector-e2e         (pairs with apps/game-collector)
```

> **Amendment (2026-10-09, issue #95):** an e2e project is nested inside the app folder
> instead of sitting as a flat sibling: `apps/<app-name>/e2e`, e.g.
> `apps/cybertec-io/e2e` (pairs with `apps/cybertec-io`). The Nx project name stays
> `<app-name>-e2e`, because `.github/workflows/deploy-affected.yml` looks up
> `<app>-e2e` by name, not by path. The nested root does not match the `apps/*` release
> group glob, so the old `!apps/*-e2e` exclusion was dropped. The flat example above is
> the superseded placement; the naming rule is unchanged. The larger alternative (moving
> the app itself to `apps/<app-name>/app`) was not adopted.

Implementing this in `projectNameFromOpts` is follow-up work — `NxProjectType` and
`NX_PROJECT_TYPES` don't yet include `'e2e'`; this ADR fixes the placement/naming
_decision_, not the code.

## Consequences

### Positive

- No new registry-parsing mechanism for apps — the generator only has to accept flags and
  write tags, matching the naming behavior that's already shipped.
- One consistent story for an app's whole identity: name, domain, platform, and type are all
  explicit inputs, none of them inferred from where the folder happens to sit.
- Formally records the naming rule already shipped in `projectNameFromOpts`, closing the
  gap flagged in review (the code had no ADR backing it).
- `type:e2e` placement is decided in the same pass instead of left as an open question.

### Negative / risks

- No location-based safety net for apps: an app can be generated with `--domain billing`
  and nothing about `apps/checkout-api` on disk will ever confirm or contradict that,
  unlike a lib where a mis-tag and a mis-placement are the same mistake. A hand-edited
  `project.json` tag drifts from reality with nothing to catch it beyond the same
  `workspaceDomains` validation 0009 relies on for libs. (Superseded: that validation now
  runs against tag-collected domains — see the 2026-10-15 amendment.)
- A domain that ships both a frontend and a backend app (e.g. a web app and its API, both
  conceptually "game-collector") will collide on `<name>` in the flat `apps/` folder
  unless the caller chooses distinguishing names (`game-collector-web` /
  `game-collector-api`) — nothing in the layout disambiguates this automatically, since
  naming is exclusively the caller's choice. Nx's own duplicate-project-name check is the
  backstop, same as 0009.
- `type:e2e` naming/placement is decided here but not yet implemented — `NxProjectType`
  needs an `'e2e'` member and `projectNameFromOpts` needs an app-pairing branch before the
  wrapper generator can scaffold e2e projects.

## More information

- ADR 0009 (`lib-directory-layout`) — the lib/tools layout and domain registry this ADR
  deliberately does _not_ reuse for apps, and why.
- ADR 0004 (`nx-module-boundaries`) — `type:app`, `type:e2e`, and the `platform:`/`domain:`
  tags apps carry.
- ADR 0005 (`application-frameworks`) — Angular / NestJS, the two stacks `type:app`
  covers.
- `tools/nx/utils/src/lib/project-options.ts` — `projectNameFromOpts`'s `type === 'app'`
  branch, the already-shipped implementation of this ADR's naming decision.
- ADR 0012 (`astro-content-sites`) — `apps/cybertec-io`, the app `apps/cybertec-io-e2e`
  pairs with under this ADR's `type:e2e` placement rule.

## Amendment (2026-10-15): `--domain` is validated against tag-collected domains

- Status: accepted
- Deciders: djmcgrath
- Implemented by (planned): the app generator's `--domain` check, using the
  `collectTags(prefix)` helper planned in `tools/nx/utils` by ADR 0009's 2026-10-14
  amendment

ADR 0009's 2026-10-14 amendment dropped the planned `workspaceDomains` map in `nx.json`:
the `domain:` tags on projects are the only domain registry. The app generator's optional
`--domain` validation (see "`domain:`/`platform:`/`type:` are explicit generator inputs")
therefore runs against `collectTags('domain:')` — the distinct `domain:` tags already on
projects in the Nx project graph — instead of `workspaceDomains`. It stays a validation
nicety: the value still comes from the flag, and an unknown domain is a new domain, which
still needs its own ADR (ADR 0004), enforced by the conformance check that amendment plans.

Supersedes the `workspaceDomains` references in "Considered options" (option 3),
"`domain:`/`platform:`/`type:` are explicit generator inputs", and "Negative / risks". The
original text is kept for the record.

## Amendment (2026-11-28): an app may own libs

- Status: accepted
- Deciders: djmcgrath
- Implemented by: ADR 0023 (issue #405)

Libs scaffolded with `--app` sit inside the app folder, as `apps/<app>/<domain>/.../<type>`, the way
`apps/<app>/e2e` already does. The app's own name, tags and flat `apps/<name>` placement are unchanged.

## Amendment (2026-11-30): an app's own project sits in `core` or `api`, and the release group is selected by tag

- Status: accepted
- Deciders: djmcgrath
- Implemented by: `apps/gamers-source/core` (the first Angular app), the `ng-app` generator planned
  in issue #117, the `apps` release group in `nx.json`, and `apps/gamers-source/api` (issue #416)
  for the .NET API

An app that owns libs (the 2026-11-28 amendment) has more than one project in its folder, so the
app's own code now sits in a named subfolder, beside `e2e` and the libs it owns. The folder name
says what the project is:

```
apps/gamers-source/core         the Angular app (Nx project `gamers-source-core`)
apps/gamers-source/api          the .NET API (Nx project `gamers-source-api`)
apps/gamers-source/e2e          its e2e project (Nx project `gamers-source-e2e`)
apps/gamers-source/<domain>/... the libs the app owns (ADR 0023)
```

- **Which apps.** Only Angular apps use `core`, and only .NET API apps use `api`. Other apps, such as
  the Astro site `cybertec-io`, keep the flat `apps/<name>` placement.
- **Names and tags are unchanged.** The Nx project name is still exactly `--name` (the
  Angular app is `gamers-source-core`), and `domain:`/`platform:`/`type:` are still explicit
  generator inputs. A generator that derives a project's directory writes `apps/<name>/core` for
  an Angular app.
- **No check for a domain named like a project folder.** The app's project folders and the domain
  folders of its libs share `apps/<app>/`, so a `--domain` named `core`, `api` or `e2e` would put
  an owned lib at `apps/<app>/core/<type>`, inside that project. The generators do not guard
  against it: a feature domain with such a name is unlikely, and a check would need a list of
  names or a scan of project roots. The `e2e` check of ADR 0023 is removed for the same reason.
- **The `apps` release group is selected by tag, not by path.** `nx.json` selects
  `tag:type:app` and excludes `tag:platform:backend`, in place of the `apps/*` glob. Every app
  carries `type:app` (ADR 0004), so an app is in the group whatever its framework or folder, and
  the e2e projects (`type:e2e`) stay out. The `platform:backend` exclusion stays until the .NET
  release path is decided (ADR 0011).
- **A releasable app has a `package.json`.** `nx release` reads an app's current version from the
  file in its project root and fails without it. The `ng-app` generator writes it
  (`node-plugin:package-json`: `name`, `version`, `private`).

Supersedes, for these apps, the flat `apps/<name>` placement in "Decision outcome" and the 2026-11-28
amendment's "flat `apps/<name>` placement are unchanged". It also replaces the 2026-10-09
amendment's remark that a nested root "does not match the `apps/*` release group glob": the group
no longer uses that glob. The original text is kept for the record.

## Amendment (2026-12-23): an app is tagged `app:<name>`, not `domain:<value>`

- Status: accepted
- Deciders: djmcgrath
- Implemented by: ADR 0004 (2026-12-23 amendment)

An app and its e2e project carry `app:<name>`, where `<name>` is the folder under `apps/`, in place of
the `domain:` tag. An app generator therefore takes no `--domain` option, and the 2026-10-15
amendment's check of it no longer applies.
