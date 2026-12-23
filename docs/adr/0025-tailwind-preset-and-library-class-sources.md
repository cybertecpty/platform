# 25. Tailwind in Angular apps: a shared preset and generated `@source` lines

- Status: proposed
- Date: 2026-12-22
- Deciders: djmcgrath
- Implemented by: issue #502 (the `sources-sync` generator in `tools/tailwind/plugin`)

## Context and problem statement

Angular apps style with Tailwind CSS v4, each through its own `src/tailwind.css`. They need the
same base styles and utilities, and Tailwind must scan the libraries whose templates use its
classes.

By default Tailwind scans from the directory the build runs in, here the workspace root. Every app
then finds every library's classes, but also carries CSS for every other app's: the
`gamers-source-core` stylesheet was 14.50 kB with or without its `@source` line, and held classes
it never renders. Limiting the scan to the app (`source('./')`) brings it to 4.35 kB, and each
library then needs an `@source` line. A missing line leaves classes unstyled and does not break the
build, so nothing reports it.

ADR 0012 covers Tailwind for the Astro site. This record covers Angular apps.

## Decision drivers

- A missing `@source` line must not pass silently.
- An app should not ship CSS for libraries it does not use.
- Adding a library dependency should not rely on anyone remembering a second edit.

## Considered options

1. **Tailwind's default scan of the whole workspace.** Rejected: nothing to maintain, but every app
   carries CSS for classes it never renders, and that grows with each app and library.
2. **One `@source` line for all of `libs`, in the preset.** Rejected for the same reason: every app
   would scan every library, including other apps' own libraries.
3. **Hand-written `@source` lines per app, with the scan limited to the app.** Rejected: a
   forgotten line is silent.
4. **`@juristr/nx-sources-sync`.** Rejected: version 0.0.9 looks for `src/styles.css` (ours is
   `src/tailwind.css`), pins `@nx/devkit` 21.1.2 (we use 23.1.1), and writes double-quoted paths
   that our Prettier config rewrites.
5. **Our own Nx sync generator, driven by the project graph.** **(chosen)**

## Decision outcome

Chosen option: **5**.

### Locked parameters

- **Preset:** `styles/preset.css` holds the shared base styles and utilities. Each app's
  `src/tailwind.css` imports `tailwindcss` and then the preset.
- **Scan scope:** each app imports Tailwind with `source('./')`, which
  `@cybertecpty/tailwind-plugin:sources-sync` adds when an import has no `source(…)`.
- **Sources:** the same generator writes a marked block with one
  `@source` line for every `core`, `feature` and `ui` library the app depends on, directly or
  transitively. Those are the types that hold components; `data-access`, `utils`, `testing` and
  `types` libraries are left out.
- **Registration:** in `nx.json`, as a global sync generator and as a sync generator of the Angular
  `application` and `dev-server` executors, so that `nx build` and `nx serve` check it and no app is
  wired up by hand.
- **Gate:** CI and `pnpm verify` run `nx sync:check`.

## Consequences

- After changing what an app depends on, run `nx sync` and commit the result. `nx sync:check`
  fails until then.
- A class written in a library of another type, or in one with no `type:` tag, is not found.
- An app whose Tailwind stylesheet is not `src/tailwind.css` is not covered.
- The generator is ours to maintain across Nx upgrades.

## More information

- [Nx sync generators](https://nx.dev/docs/concepts/sync-generators)
- [Tailwind: detecting classes in source files](https://tailwindcss.com/docs/detecting-classes-in-source-files)
