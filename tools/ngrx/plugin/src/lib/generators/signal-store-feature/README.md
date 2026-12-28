# `signal-store-feature` generator

Scaffolds an NgRx signal store feature in a project, with a spec, and exports it from the project's
barrel. The feature file is named for the feature (`book-search` becomes `with-book-search.ts`,
exporting `withBookSearch`) and holds:

- a state type, `BookSearchFeatureState`, empty for you to fill in, and its initial state,
  `initialBookSearchFeatureState`. The names differ from a `book-search` store's, so both can be
  exported from one project,
- the `withBookSearch()` function, built with `signalStoreFeature` and `withState`.

The spec builds a store from the feature and checks it exists. Both files go in the `lib` folder of
the project's source root, under `--directory`.

The generator fails unless the project is tagged `type:app`, `type:core`, `type:data-access`,
`type:feature`, `type:ui` or `type:utils`. It also fails when the feature or its spec already exists, so a rerun cannot replace a feature
you have edited; delete the files first to regenerate. It does not add `@ngrx/signals` to the
workspace; install it yourself.

## Usage

```sh
nx g @cybertecpty/ngrx-plugin:signal-store-feature {name} --project={project}
```

## Options

- `name` — the first positional argument. The feature's name, in kebab-case, starting with a
  letter and without the `with-` prefix.
- `--project` — the project to add the feature to.
- `--directory` — the folder under the project's `src/lib` to place the feature in. Defaults to
  `src/lib` itself. The path is always read from `src/lib`, so `..` cannot leave it.
- `--export` — export the feature from the project's barrel (`src/index.ts`). Defaults to `true`.
- `--skipFormat` — skip formatting files.
