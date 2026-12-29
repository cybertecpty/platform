# `ts-lib` generator

Creates a TypeScript library under `libs/<domain>[/<subdomain>...]/[<group>/]<type>`, or
`tools/[<group>/]<type>` for `--platform=tools`, wrapping `@nx/js:library` with the workspace's naming,
directory, and tag conventions (ADR 0009).

## What it does

- Restricted to `--type` values that are genuinely framework-agnostic (`testing`, `types`,
  `utils`). `core`/`feature`/`ui`/`data-access` are Angular-only (`@nx/angular:library`).
- Rejects the backend types `api`, `services` and `infra` with an error: the backend is .NET, and
  its libraries are created with `dotnet new`, not this generator (ADR 0017).
- Rejects a `--platform=frontend` `utils` or `testing` library: those are Angular libraries, so use
  `nx g @cybertecpty/angular-plugin:ng-lib` instead. A frontend `types` library is allowed.
- `--platform` is required (all three types are platform-polymorphic, ADR 0009). `--platform=tools` places
  the project under `tools/[<group>/]<type>` (ADR 0009's `tools/` grammar).
- `--domain` is required for every platform except `tools`. A `tools/` project is domain-exempt — it
  gets no `domain:` tag — so `--domain` with `--platform=tools` is rejected, not silently dropped.
- Derives the project's `name`, `directory`, and `platform:`/`type:`/`domain:` tags from
  `--domain`/`--group`/`--name` via the shared `@cybertecpty/nx-utils` helpers
  (`projectNameFromOpts`, `projectDirFromOpts`, `projectTagsFromOptions`) rather than taking a raw
  `--directory`.
- A library under `libs/` of a product domain (not `shared`) is tagged `app:any`, so any app may use
  it (ADR 0004).
- `--app` makes the library app-owned (ADR 0023): it is placed under `apps/<app>/` in place of
  `libs/`, with the same `<domain>[/<subdomain>...]/[<group>/]<type>` below it, and gets an
  `app:<app>` tag. The name is unchanged. `<app>` is the app's folder under `apps/`, not a project name, and it must hold a
  `type:app` project that shares the library's platform (a `shared` library fits any app). `--app` is rejected with `--platform=tools`
  and the `shared` domain, and nothing is written when it is rejected.
- Forwards every other option to `@nx/js:library` unchanged, with workspace defaults applied
  where the native generator's own default doesn't match this workspace's conventions
  (`unitTestRunner: vitest`, `linter: eslint`, `testEnvironment: node`, `strict: true`).
- Forces a `type:testing` library to `bundler: none` even if a buildable bundler is requested
  (`forceTestingLibNotBuildable` in `@cybertecpty/nx-utils`) — a production library importing a
  buildable testing-helpers lib would otherwise pull it in as a real buildable dependency.
- Replaces the Vitest scaffold `@nx/js:library` writes with the ADR 0018 layout: a
  `vitest.config.mts` that extends the root `vitest.base.mts`, no `jest.config.*`, a Vitest
  `tsconfig.spec.json` (`configureVitestProject` in `@cybertecpty/nx-utils`). `--unitTestRunner=jest` is rejected with a pointer to ADR 0018.
- Gives a `type:types` library no code of its own: it removes upstream's sample source and spec
  and the `vitest.config.mts`, and leaves `src/index.ts` as `export {};`. The `typecheck`
  target stays.
- Adds `vitest/globals` to a `type:testing` library's `tsconfig.lib.json` `compilerOptions.types` —
  its own source (mocks, builders, fixtures) commonly uses Vitest globals outside `*.spec.ts`.
- Removes `node` from a `platform:shared` library's `tsconfig.lib.json` `compilerOptions.types`,
  so a Node global in its source fails `typecheck` (ADR 0004, issue #164). `platform:shared` also
  rejects `--unitTestRunner=none`, which would leave the library with no `typecheck` target.
- Re-sorts `tsconfig.base.json`'s `paths` map alphabetically after delegating.
- Adds the `typecheck` target stub (issue #48) unless `--unitTestRunner=none`.
- Formats generated files unless `--skipFormat` is passed.

## Usage

```bash
pnpm nx g @cybertecpty/js-plugin:ts-lib <type> --domain=<domain> [options]
```

## Options

| Option               | Type    | Required                | Default  | Notes                                                                                                                                                                              |
| -------------------- | ------- | ----------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`               | string  | yes                     | —        | Positional 0. `testing` \| `types` \| `utils`. `api` \| `services` \| `infra` are rejected (ADR 0017).                                                                             |
| `domain`             | string  | yes, except for `tools` | —        | Product domain, optionally with `/`-separated subdomains (e.g. `billing/checkout`). A subdomain first needs its boundary row in `DEP_CONSTRAINTS` (`domainFamilyRows`).            |
| `platform`           | string  | yes                     | —        | `frontend` \| `shared` \| `tools`. `frontend` is rejected for `utils` and `testing` (use `ng-lib`).                                                                                |
| `app`                | string  | no                      | —        | Owning app (ADR 0023): places the library under `apps/<app>/...` and adds an `app:<app>` tag.                                                                                      |
| `group`              | string  | no                      | —        | Distinguishes this library from siblings of the same type. May nest with `/`. `shared` domain only; divide a product domain into subdomains instead (`--domain=billing/checkout`). |
| `name`               | string  | no                      | derived  | Literal project-name override. Does not change where the project lives.                                                                                                            |
| `bundler`            | string  | no                      | `none`   | `swc` \| `tsc` \| `rollup` \| `vite` \| `esbuild` \| `none`. Forced to `none` for `testing`.                                                                                       |
| `linter`             | string  | no                      | `eslint` | `eslint` \| `none`.                                                                                                                                                                |
| `unitTestRunner`     | string  | no                      | `vitest` | `vitest` \| `none` (ADR 0018 — Vitest only).                                                                                                                                       |
| `tags`               | string  | no                      | —        | Freeform tags appended after the derived `platform:`/`type:`/`domain:` tags.                                                                                                       |
| `publishable`        | boolean | no                      | `false`  |                                                                                                                                                                                    |
| `importPath`         | string  | no                      | —        | Required for a publishable library.                                                                                                                                                |
| `useProjectJson`     | boolean | no                      | —        |                                                                                                                                                                                    |
| `enableTypedLinting` | boolean | no                      | `false`  | ADR 0006 — off by default for lint performance.                                                                                                                                    |
| `skipTsConfig`       | boolean | no                      | `false`  |                                                                                                                                                                                    |
| `skipPackageJson`    | boolean | no                      | `false`  |                                                                                                                                                                                    |
| `skipTypeCheck`      | boolean | no                      | `false`  |                                                                                                                                                                                    |
| `includeBabelRc`     | boolean | no                      | —        |                                                                                                                                                                                    |
| `testEnvironment`    | string  | no                      | `node`   | `jsdom` \| `node`.                                                                                                                                                                 |
| `strict`             | boolean | no                      | `true`   |                                                                                                                                                                                    |
| `minimal`            | boolean | no                      | `false`  | No `README.md` generated for the library itself.                                                                                                                                   |
| `skipFormat`         | boolean | no                      | `false`  |                                                                                                                                                                                    |

## Examples

```bash
# libs/shared/orchestration/utils, named orchestration-utils, tagged platform:shared
pnpm nx g @cybertecpty/js-plugin:ts-lib utils --domain=shared --platform=shared --group=orchestration

# libs/shared/format/currency/utils, named format-currency-utils, tagged domain:shared
pnpm nx g @cybertecpty/js-plugin:ts-lib utils --domain=shared --platform=shared --group=format/currency

# libs/billing/checkout/types, tagged app:any, domain:billing-checkout, platform:shared
pnpm nx g @cybertecpty/js-plugin:ts-lib types --domain=billing/checkout --platform=shared

# tools/nx/testing, named nx-testing, tagged platform:tools,type:testing — no --domain
pnpm nx g @cybertecpty/js-plugin:ts-lib testing --platform=tools --group=nx
```
