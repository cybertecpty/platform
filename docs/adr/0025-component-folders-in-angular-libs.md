# 25. A folder per multi-file component in Angular libraries — no folders by kind of file

- Status: accepted
- Date: 2026-12-22
- Deciders: djmcgrath
- Implemented by: issue #504: the `ng-comp` and `ng-lib` generators (`tools/angular/plugin`); issue #509: the `signal-store`
  and `signal-store-feature` generators (`tools/ngrx/plugin`), and how `ng-comp` reads `--path`

## Context and problem statement

`ng-lib` gave a new library folders named for kinds of file (`components`, `directives`, `forms`,
`pipes`, `pages`, `features`, `services`, `stores`), and `ng-comp` put each component under
`components/`. What should the layout under an Angular library's `src/lib` be?

## Decision drivers

- A library's `type:` tag already limits what kind of code it holds.
- The files of one item (class, template, styles, spec) belong together.
- A generated library should hold no empty folders that may never be used.

## Considered options

1. Folders by kind of file.
2. One folder per item, directly under `src/lib`.
3. All files directly in `src/lib`.
4. A required topic folder for every item.
5. A folder per component, except one whose template and styles are both inline. **(chosen)**

Option 1 adds a level that says what the file names and contents already say, and splits related
items across folders. Option 2 gives a folder to a component that is only its class and spec.
Option 3 mixes the files of every item in one folder. Option 4 makes the
caller name a topic even when a library has only one.

## Decision outcome

Chosen option: **5**.

- `ng-comp` creates a component with both `--inlineTemplate` and `--inlineStyle` directly in
  `src/lib`, and any other component in `src/lib/{name}/`.
- `--path` places it elsewhere under `src/lib`, for example to group items by topic.
- `ng-lib` creates an empty `src/lib` in `core`, `data-access`, `feature`, `testing` and `ui`
  libraries. A routed library also has its routes file there.

## Consequences

- `src/lib` of a large library is a long flat list until its items are grouped with `--path`.
- The decision covers `ng-comp`, `ng-lib` and, since the amendment below, the signal store
  generators.
- Nothing checks the layout by lint.

## Amendment (2026-12-23): signal stores and store features

`signal-store` and `signal-store-feature` wrote to `src/lib/stores/` and `src/lib/features/`. Without
`--directory`, both now write their class or function and its spec directly in `src/lib`. `--directory` is always read with
`src/lib` as its root, so it cannot name a folder outside it.
`ng-comp` reads `--path` the same way, where it used to reject a path that led outside.

## Amendment (2027-01-01): generated components are single-file by default

`ng-comp`, the `ng-lib` starter component and the `nx.json` defaults for the `@nx/angular`
generators now default `inlineTemplate` and `inlineStyle` to `true`. A small reusable component's
template, styles and logic are read and changed together, so it should fit in one file. This is not
required of every component: a larger one, such as a page component that is the parent of several
smaller presentational components, may use separate files, generated with `--inlineTemplate=false`
or `--inlineStyle=false`.

- With `ng-comp`, a folder per component is now the exception, for a component with a separate
  template or style file. The `ng-lib` starter component still gets the folder that
  `@nx/angular:library` makes for it.
- The component style default is `css`, because library tests and builds do not compile inline
  SCSS. Application stylesheets stay SCSS.
- Nothing checks this by lint, and there is no fixed line limit.
