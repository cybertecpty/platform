---
paths:
  - 'tools/*/plugin/**'
  - 'tools/nx/utils/**'
---

# Nx plugin generators & executors

Moved here from `docs/agents/conventions.md` §8. Loads when working in an Nx plugin project or `nx-utils`.
A change in `nx-utils` that alters what a generator writes is a generator change: the real run
below applies to it.

- Use template files with `generateFiles` for generator output whenever viable. Name
  those files with a `__tmpl__` suffix (e.g. `generator.ts__tmpl__`) and pass
  `{ tmpl: '' }` in the substitutions — not the `.template` suffix Nx also strips.
  `__tmpl__` is what the workspace already uses (`generators/plugin/files/src/lib/.gitkeep__tmpl__`),
  and a `__tmpl__` name falls outside the `src/**/*.ts` / `**/!(*.ts)` globs that lint,
  typecheck, and asset-copy would otherwise apply to it.
- Keep a template in the plugin project whose generator writes it. One that more than one
  generator writes, across plugins, may live in the shared `nx-utils` lib (the Vitest config and
  spec tsconfig do). A lib built with `@nx/js:tsc` copies only `.ts` files, so add an `assets`
  entry for the template folder to its `project.json`. Without it the build leaves the templates out
  of `dist` and `generateFiles` finds nothing.
- "Generator output" includes `schema.ts`, `schema.json` and READMEs. Don't build file contents
  in code (`writeJson`, string-building, rewriting upstream output) when a template would do.
  For a JSON value, write `<%- JSON.stringify(value) %>`: `<%= %>` HTML-escapes its output, so a
  quote in a description would become `&#34;`, while `JSON.stringify` inside the unescaped tag
  yields valid JSON.
- Keep generator/executor folders to actual implementations; supporting constants,
  helpers, and types go in sibling `src/lib/defaults/`, `src/lib/utils/`, etc.
- Check a path option with `isBelowWorkspaceRoot` from `@cybertecpty/nx-utils` before reading or
  writing with it: neither the `Tree` nor `join` keeps a `..` inside the workspace. It rejects the
  workspace root itself, so for an output, pass the full file path and a root destination stays
  valid. It compares path text only, so a symlink can still lead out.
- Set a target on a project with `addProjectTarget` from `@cybertecpty/nx-utils`, not by assigning
  to `projectConfig.targets`. It replaces a target of that name that runs the same executor, so a
  rerun leaves the project unchanged, but throws when the existing target runs a different one, so
  a generator can't silently wipe out a target the user wrote. Pass `{ replace: true }` only when
  overwriting is the point.
- Name a boolean option for what it does when it is not the default. An opt-in feature is
  `add…` and defaults to `false` (`addEntities`). An opt-out is `skip…` and defaults to `false`
  (`skipLogger`, `skipFormat`). A feature most runs want is on by default and gets a `skip…`
  option, not an `add…` that defaults to `true`. Never a `skip…` that defaults to `true`, because
  turning it off reads as a double negative (`--skipEvents=false`).
- A generator accepts only the options it lists (#571). `schema.json` sets
  `additionalProperties: false`, and the options type takes what it needs from a shared or upstream
  type with `Pick`, not `Except`, so a new option there is not accepted unnoticed. Don't also
  check in code for an option that the schema and type exclude. A check on the value of a listed
  option stays, since a direct call skips the schema.
- Each generator checks its own options before it writes anything (`assertValidAppOption` or
  `assertAppCanOwnLib` for `app`). Helpers that derive or normalize values, such as
  `projectDirFromOpts` and `projectTagsFromOptions`, don't reject them, so a new generator can't
  rely on one to (#551).
- A generator that builds identifiers from its `name` option (`{Name}State`, `with{Name}`) allows
  only kebab-case starting with a letter, because a leading digit gives an identifier that does not
  compile. Put the pattern in `schema.json`, and check it in code as well (`assertValidName` from
  `@cybertecpty/nx-utils`): the exported generator function is callable without the schema, which
  only the Nx CLI applies.
- A generator that writes a named artifact refuses to overwrite one that exists, with
  `assertFilesAbsent(tree, directory, fileName)` from `@cybertecpty/nx-utils`. `generateFiles` and
  most upstream generators replace a file without a warning, so a rerun would erase the user's
  edits. Check before calling the upstream generator.
- When a generator's output goes into a folder that other items share, check for two clashes: every
  file the run writes (templates and styles too, not only the `.ts` and spec), and the names
  exported by sibling generators given the same `name`.
- Add an export to a project's barrel with `addProjectExport(tree, projectConfig, modulePath)` from
  `@cybertecpty/nx-utils`, which writes `export * from './lib/…'` relative to the source root from
  the module's workspace-relative path (no extension). Use `addBarrelExport(tree, barrelPath,
statement)` for any other export statement. Neither sorts or formats, so run `formatFiles`
  afterwards. Both skip a statement the barrel already holds and create a barrel that is missing.
  Don't edit the barrel's text by hand.
- Change the `Tree` only in the generator body, including when running another generator. A returned
  `GeneratorCallback` runs after the files are written to disk, so its `Tree` edits are never saved.
  Keep callbacks for work that needs real files, such as installing packages or `dotnet add`.
- Nx calls whatever a generator returns, so return nothing or a `GeneratorCallback`. When another
  generator needs a value, such as a path, export a separate function for it. A spec that calls the
  generator function directly does not catch a wrong return value, so run it through the CLI.
- Don't name an option `version`: the `nx` CLI takes `--version` as its own flag, and the generator
  receives `false`. Use `vers`.
- Before the PR, run the generator for real, not only as a dry run, and run what it made through the
  project's own checks. A spec with a fake upstream generator, and `--dry-run`, show file names. They
  don't show whether the generated project passes `nx test`, `nx lint` and `nx typecheck`, or how it
  meets the workspace's existing targets and config. A generator that wraps an upstream one also gets
  three runs a spec with a fake upstream cannot give: rerun it after editing a generated file (is
  the edit kept?), run it twice and read the barrel (is an export added twice?), and pass options
  that conflict (does `name` agree with the last segment of `path`?). Do all of this in a throwaway worktree (see
  `commit-push-pr`, "Before you start"): generate one project of each type the generator makes, run
  `nx run-many -t test lint typecheck -p {projects}` (and `build` for a buildable one), and read the diff
  of `nx.json`, `package.json` and `tsconfig.base.json`, which an upstream generator may have written
  to. Run `pnpm clean:nx` after generating and before `nx lint`: the project graph computed before the
  generator ran is stale, so `@nx/dependency-checks` reports the wrong packages and `lint --fix`
  writes them. Don't `rm -rf dist` while cleaning up: builds that depend on the removed outputs fail
  with `Cannot find module '@cybertecpty/...'`. Rebuild with `nx build {project} --skip-nx-cache`.
  A generator that wraps an upstream schematic with `wrapAngularDevkitSchematic` makes Nx write the
  whole workspace back, so the run rewrites unrelated projects' `project.json` files: check
  `git status` after it and revert what the generator did not mean to change.
  Then remove the worktree. To see what a TypeScript generator would write without touching disk,
  load it in Node with `registerTsProject` (from `nx/src/plugins/js/utils/register`) and run it on
  `new FsTree(root, false)` (from `nx/src/generators/tree`); nothing is flushed.

## Scaffold with the workspace wrappers

Add a generator with `nx g @cybertecpty/nx-plugin:nx-gen {name} --project={plugin}` and an
executor with `nx g @cybertecpty/nx-plugin:nx-exec {name} --project={plugin}`, not the raw
`@nx/plugin` generators. Both wrappers apply the conventions below; the plugin's `README.md` lists
exactly what each one rewrites.

- The target must be a `type:plugin` project, named by `--project`, not a path.
- The wrappers refuse to overwrite an existing artifact, whether its folder or its collection
  entry. `@nx/plugin` itself overwrites both silently, so to regenerate, delete the folder first.
- Each artifact gets its own folder: `src/lib/generators/{directory}/` or
  `src/lib/executors/{directory}/`. `--directory` defaults to `name` and is only for when the
  folder should differ from the collection key.
- `name` must start with a letter, because it becomes part of TypeScript identifiers
  (`{name}Generator`, `{Name}ExecutorOptions`). `directory` is only a folder, so it may start with
  a digit.
- A generator spec builds its tree with `createWorkspaceTreeFixture` from `@cybertecpty/nx-testing`.
  Nx's `createTreeWithEmptyWorkspace` sets the tree up for `oxfmt`, which we don't install, so
  `formatFiles` leaves the output unformatted and only warns.
- File names are fixed: `generator.ts` / `generator.spec.ts` or `executor.ts` /
  `executor.spec.ts`.
- `schema.d.ts` becomes a type-checked `schema.ts`, and its interface is named
  `{Name}GeneratorOptions` / `{Name}ExecutorOptions`, not `…Schema`.
- The plugin's `src/index.ts` re-exports the default function and its options type, and the
  `generators.json` / `executors.json` collection is alpha-sorted.
- Each artifact folder has its own `README.md`: its purpose, its options, and a usage command
  (generators) or an example target (executors).

Executors also follow these rules:

- `schema.json` is strict: `version: 2`, `additionalProperties: false`, an explicit
  `required`, and a description on every property.
- The executor is a default-exported `PromiseExecutor<{Name}ExecutorOptions>`, with JSDoc. It
  fails with `{ success: false }` and a `logger.error` when `context.projectName` is missing,
  logs through `logger` (never `console`), and returns a structured `{ success }`.
- Specs build their context with `createExecutorContextFixture` from `@cybertecpty/nx-testing`,
  not a hand-rolled `ExecutorContext`.
- Out of scope until a real need appears: batch implementations, custom hashers, and wiring a
  target into a consuming project.

## Sync generators

- Register a new [sync generator](https://nx.dev/docs/concepts/sync-generators) in `nx.json` twice:
  under `sync.globalGenerators`, and as a `syncGenerators` default in `targetDefaults` for the
  executors whose targets consume its output (`build` and `serve`), so no project is wired up by
  hand.
- The Nx daemon keeps running the plugin code it has loaded. After adding or editing a local
  generator, run `pnpm clean:nx` before trusting `nx sync`: it can report "up to date" from the old
  code, or fail to find a new plugin.

## Generator changes — update all surfaces together

1. `generator.ts` (runtime) 2. `schema.ts` (option types) 3. `schema.json` (CLI
   schema) 4. `generator.spec.ts` (unit coverage) 5. generator-local `README.md` 6. the plugin's
   root `README.md`, which lists its generators (the `nx-plugin` scaffold leaves only Nx boilerplate
   there).
