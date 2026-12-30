# `nx-plugin` generator

Scaffold another tools plugin at `tools/{group}/plugin`, wrapping `@nx/plugin:plugin` with the
workspace naming, directory and tag conventions (ADR 0009).

## Usage

```sh
nx g @cybertecpty/nx-plugin:nx-plugin {group}
```

e.g. `nx g @cybertecpty/nx-plugin:nx-plugin release` generates `release-plugin` at
`tools/release/plugin`.

## What it changes on top of `@nx/plugin:plugin`

- Takes a `group` instead of a raw `directory`, and derives the project name
  (`{group}-plugin`), directory and tags from the shared ADR 0009 helpers.
- Always tags the project `platform:tools` and `type:plugin`, which `nx-gen` and `nx-exec` require.
- Adds a `typecheck` target stub, so the plugin's specs are type-checked in CI from the start
  (issue #48).
- Rejects any option its schema does not list, such as `--app` or `--domain`: a tools project has
  neither.
- Takes no `bundler` or `buildable`: a plugin's build is driven by `compiler`.

## Options

- `group` (required, positional): the `tools/{group}/plugin` folder segment and the project-name
  prefix.
- `name`: overrides the derived `{group}-plugin` project name. The directory still comes from
  `group`.
- `tags`: extra comma-separated tags, appended to `platform:tools` / `type:plugin`. An `app:`,
  `domain:`, `platform:` or `type:` tag is rejected.

Every other option (`importPath`, `linter`, `unitTestRunner`, `compiler`, `e2eTestRunner`,
`publishable`, …) is forwarded to `@nx/plugin:plugin` unchanged; `--help` lists them.

`unitTestRunner` defaults to `vitest` and rejects `jest` (ADR 0018). The generated project gets a
`vitest.config.mts` that extends the root `vitest.base.mts`, and no `jest.config.*` (`configureVitestProject` in `@cybertecpty/nx-utils`).
