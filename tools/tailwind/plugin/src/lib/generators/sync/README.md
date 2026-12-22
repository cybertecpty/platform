# `tailwind-sync` generator

An Nx [sync generator](https://nx.dev/docs/concepts/sync-generators) that keeps the `@source` lines
in each app's `src/tailwind.css` in step with the libraries the app depends on, so Tailwind scans
the classes those libraries use.

## What it does

For every app with a `src/tailwind.css`, it writes one `@source` line for each library the app
depends on, directly or transitively, between two marker comments:

```css
@import 'tailwindcss' source('./');
/* tailwind-sync:start (written by `nx sync`, do not edit) */
@source '../../../libs/shared/ui/src';
/* tailwind-sync:end */
```

It also adds `source('./')` to the `tailwindcss` import, so Tailwind's automatic scanning covers
only the folder holding the stylesheet. Without it, Tailwind scans the whole workspace and every
app carries CSS for classes it never renders. An import that already has a `source(…)` is kept. Only
`@import 'tailwindcss'` is changed: an app that imports Tailwind in parts adds `source(…)` itself.

The block goes after the last `@import` the first time, and stays where it is after that. Lines
outside it are left alone. The run fails, changing nothing, unless a stylesheet's markers are exactly one start
followed by one end.

## Usage

It is registered in `nx.json` under `sync.globalGenerators`, so it needs no per-app setup:

```sh
pnpm nx sync
```

`pnpm nx sync:check` fails when a block is out of date. CI and `pnpm verify` run it.

## Options

None.
