# `ng-lib` generator

Creates an Angular library under `libs/<domain>[/<subdomain>...]/[<group>/]<type>`, wrapping
`@nx/angular:library` with the workspace's naming, directory, and tag conventions (ADR 0009).

## What it does

- `--type` is one of `core`, `data-access`, `feature` and `ui` (the Angular library types), or
  `testing` and `utils` (the `platform:frontend` forms, ADR 0009). A `types` library comes from
  `nx g @cybertecpty/js-plugin:ts-lib`. `--platform` is not an option: every library is
  `platform:frontend`.
- `--domain` is required. The project's `name`, `directory` and `platform:`/`type:`/`domain:` tags
  are derived from `--domain`/`--group`/`--name` through the shared `@cybertecpty/nx-utils` helpers,
  so there is no `--directory`.
- Without `--app`, a library of a product domain (not `shared`) is tagged `app:any`, so any app may
  use it (ADR 0004).
- `--app` makes the library app-owned (ADR 0023): it is placed under `apps/{app}/` in place of
  `libs/`, with `{domain}[/{subdomain}...]/{type}` below it, and gets an
  `app:{app}` tag. The name is unchanged. `{app}` is the app's folder under `apps/`, not a project name,
  and it must hold a `platform:frontend` `type:app` project. `--app` is rejected with the `shared` domain, and nothing is written when it
  is rejected.
- Applies per-type defaults for `routing`, `skipModule` and `standalone`, and forces the ones a type
  cannot have:

  | Type          | `routing`              | `skipModule`          | `standalone`           |
  | ------------- | ---------------------- | --------------------- | ---------------------- |
  | `core`        | `false`                | `true`                | `false`                |
  | `feature`     | `true`                 | `true`                | `false`                |
  | `ui`          | always `false` (warns) | `true`                | `false`                |
  | `data-access` | always `false` (warns) | always `true` (warns) | always `false` (warns) |
  | `utils`       | always `false`         | always `true`         | always `false`         |
  | `testing`     | always `false` (warns) | always `true` (warns) | always `false` (warns) |

  A cell without "always" is a default the caller can change. With `standalone` and `skipModule`
  at these defaults a library is generated without a starter component or module; a `feature`
  library gets its routes file.

- Names the routes file of a routed library (a `feature` library, or a `core` library with
  `--routing`) after the library, so `billing-feature` gets `src/lib/billing-feature.routes.ts`
  instead of Nx's `lib.routes.ts`, and points the `src/index.ts` export at it. It also makes the
  file's `Route` import a type import, which the workspace's `consistent-type-imports` rule
  requires.
- Registers a `--lazy` library in the `--parent` route file by its routes export
  (`.then(m => m.billingFeatureRoutes)`) when the library has no module. `@nx/angular:library`
  would name a `BillingFeatureModule` that a library generated with the defaults does not export.
  A standalone library, or one with a module, keeps the registration Nx writes.

- Adds the files in `files/<type>/`. A `core`, `data-access`, `feature`, `testing` or `ui`
  library gets an empty `src/lib` (a `.gitkeep`), with no folders by kind of file (ADR 0025). A routed library also has its routes file there. A `utils` library gets
  `src/lib/<topic>.ts`, its spec (not with `--unitTestRunner=none`), and a barrel export.
  `<topic>` is the project name without its `-utils` suffix, so `billing-format-utils` gets
  `billing-format.ts`.
- Writes `export {};` to a buildable or publishable library's `src/index.ts` when it is empty (the
  `core`, `data-access` and `ui` types generate no starter component). ng-packagr fails an
  entrypoint that exports nothing with "failed to get symbol for entrypoint".
- Forces a `type:testing` library to `buildable: false` and `publishable: false`
  (`forceTestingLibNotBuildable` in `@cybertecpty/nx-utils`): a production library importing a
  buildable testing-helpers library would otherwise pull it in as a real buildable dependency.
- Uses `vitest-analog` as the unit test runner (ADR 0018). Replaces the scaffold's
  `vite.config.mts` with a `vitest.config.mts` that merges the root `vitest.base.mts` and keeps the
  Analog plugin and `src/test-setup.ts` (`configureAngularVitestProject`), and allows `.mts`
  imports in `tsconfig.spec.json`. `--unitTestRunner=jest` is rejected.
  `vitest-angular` is accepted by the schema, but `@nx/angular` rejects it while the workspace's
  Vitest is outside the range it pins (`^4.0.8`).
- Removes the root `vitest.config.ts` and the `@nx/vite` and `vite` dependencies the upstream
  generator adds (`withoutUpstreamVitestSideEffects` in `@cybertecpty/nx-utils`).
- Adds `vitest/globals` to a `type:testing` library's `tsconfig.lib.json` `compilerOptions.types`,
  since its own source (mocks, fixtures) commonly uses Vitest globals outside `*.spec.ts`.
- Re-sorts `tsconfig.base.json`'s `paths` map alphabetically after delegating.
- Adds the `typecheck` target stub (issue #48) unless `--unitTestRunner=none`.
- Forwards every other listed option to `@nx/angular:library`.
- Formats generated files unless `--skipFormat` is passed.

## Usage

```bash
pnpm nx g @cybertecpty/angular-plugin:ng-lib {type} --domain={domain} [options]
```

## Options

| Option           | Type    | Required | Default         | Notes                                                                                                                                                                              |
| ---------------- | ------- | -------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`           | string  | yes      | —               | Positional 0. `core` \| `data-access` \| `feature` \| `testing` \| `ui` \| `utils`.                                                                                                |
| `domain`         | string  | yes      | —               | Product domain, optionally with `/`-separated subdomains (e.g. `billing/checkout`).                                                                                                |
| `app`            | string  | no       | —               | Owning app (ADR 0023): places the library under `apps/{app}/...` with an `app:{app}` tag.                                                                                          |
| `group`          | string  | no       | —               | Distinguishes this library from siblings of the same type. May nest with `/`. `shared` domain only; divide a product domain into subdomains instead (`--domain=billing/checkout`). |
| `name`           | string  | no       | derived         | Literal project-name override. Does not change where the project lives.                                                                                                            |
| `unitTestRunner` | string  | no       | `vitest-analog` | `vitest-analog` \| `vitest-angular` \| `none` (ADR 0018 — Vitest only).                                                                                                            |
| `buildable`      | boolean | no       | `false`         | Always `false` for `testing`.                                                                                                                                                      |
| `publishable`    | boolean | no       | `false`         | Always `false` for `testing`. Requires `importPath`.                                                                                                                               |
| `importPath`     | string  | no       | —               | Required for a publishable library.                                                                                                                                                |
| `routing`        | boolean | no       | by type         | See the table above.                                                                                                                                                               |
| `lazy`           | boolean | no       | `false`         | With `--parent`, registers with `loadChildren` when `true` and `children` when `false`.                                                                                            |
| `parent`         | string  | no       | —               | Parent route configuration to register the library in. Requires `--routing`.                                                                                                       |
| `standalone`     | boolean | no       | by type         | A starter standalone component. See the table above.                                                                                                                               |
| `skipModule`     | boolean | no       | by type         | See the table above.                                                                                                                                                               |
| `prefix`         | string  | no       | `ct`            | Selector prefix. `ct` is for Cybertec, and keeps selectors apart from Cypress's `cy`.                                                                                              |
| `style`          | string  | no       | `css`           | `css` \| `scss` \| `sass` \| `less` \| `none`. Applies to a starter standalone component.                                                                                          |
| `linter`         | string  | no       | `eslint`        | `eslint` \| `none`.                                                                                                                                                                |
| `strict`         | boolean | no       | `true`          | Stricter type checking and build optimization options.                                                                                                                             |
| `tags`           | string  | no       | —               | Freeform tags appended after the derived `platform:`/`type:`/`domain:` tags. An `app:`, `domain:`, `platform:` or `type:` tag is rejected.                                         |
| `skipFormat`     | boolean | no       | `false`         |                                                                                                                                                                                    |

The component options of `@nx/angular:library` (`displayBlock`, `inlineStyle`, `inlineTemplate`,
`viewEncapsulation`, `changeDetection`, `selector`, `skipSelector`, `skipTests`, `flat`) apply to a
starter standalone component and are forwarded unchanged, except that `inlineStyle` and
`inlineTemplate` default to `true`, so the component is a single file. `addModuleSpec`, `compilationMode`,
`enableTypedLinting`, `skipPackageJson` and `skipTsConfig` are forwarded unchanged too; see
`schema.json` for their descriptions.

## `nx.json` defaults

The `@nx/angular:library` and `@nx/angular:component` entries in the `generators` section of
`nx.json` hold the values `@nx/angular:library` would write there itself on its first run
(`linter`, `unitTestRunner`, `strict`, `prefix`, `style`). With them in place a run leaves
`nx.json` unchanged. The `style`, `inlineStyle` and `inlineTemplate` values are the workspace's
single-file component defaults. They only apply when someone runs the Nx generator directly, because `ng-lib`
passes its own options. Keep them: without them the first `ng-lib` run edits `nx.json`.

## Buildable and publishable libraries

A `--buildable` or `--publishable` library gets a `package.json` from `@nx/angular:library` whose
`peerDependencies` are `@angular/common` and `@angular/core`, whatever the library contains. The
generator sets the `@angular/*` peers to the Angular packages the library's source imports
(`replaceAngularPeerDependencies`), so a routed `feature` library gets `@angular/router` only, and a
library with a starter component gets `@angular/core` only. That is what `@nx/dependency-checks`
expects, so the first `nx lint` passes without `--fix`. A kept peer keeps the range Nx wrote, and a
new one takes a caret on the major version of its range in the root `package.json`. Peers outside `@angular/` are left alone.
The peers are not kept up to date afterwards: import another Angular package, and `nx lint --fix`
adds it.

A `--publishable` library is not part of any `nx release` group: `nx.json` has only the `apps`
group, and publishing libraries to npm is deferred until a real package exists (ADR 0011). Nx logs
"Could not find a release group that includes {project}" when one is generated. The message is
informational, and the library is still created. The `ts-lib` generator behaves the same way.

## Examples

```bash
# libs/billing/ui, named billing-ui, tagged app:any,domain:billing,platform:frontend,type:ui
pnpm nx g @cybertecpty/angular-plugin:ng-lib ui --domain=billing

# libs/billing/checkout/feature, with billing-checkout-feature.routes.ts
pnpm nx g @cybertecpty/angular-plugin:ng-lib feature --domain=billing/checkout

# libs/shared/angular/logging/utils, named angular-logging-utils, tagged domain:shared
pnpm nx g @cybertecpty/angular-plugin:ng-lib utils --domain=shared --group=angular/logging
```
