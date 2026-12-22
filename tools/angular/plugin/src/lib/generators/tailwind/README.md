# `ng-tailwind` generator

Sets up an existing Angular app for Tailwind CSS v4, wrapping the `tailwind` schematic of
`@schematics/angular`, the one behind `ng add tailwindcss`.

## What it does

For the app named by `--project`, the schematic:

- Adds `tailwindcss`, `@tailwindcss/postcss` and `postcss` to the root `package.json` as dev
  dependencies. A package that is already present keeps its version.
- Registers `@tailwindcss/postcss` in the app's PostCSS configuration: it updates `.postcssrc.json`
  or `postcss.config.json` when the app or the workspace root has one, and creates `.postcssrc.json`
  in the app's root when neither exists.
- Imports Tailwind with `@import 'tailwindcss';`. It appends the line to the first `.css` entry of
  the build's `styles`. When there is none, as in an SCSS-only app, it creates `tailwind.css` in the
  app's source root and adds it at the start of `styles`.

The generator then formats the files it wrote, unless `--skipFormat` is set. Running it again
changes nothing.

## Usage

```sh
nx g @cybertecpty/angular-plugin:ng-tailwind --project={app}
```

## Options

- `project` — the name of the app project to set up for Tailwind CSS. Required, and prompted for
  when it is missing. It must be a project with a `build` target.
- `skipFormat` — skip formatting the generated files. Defaults to `false`.

## Known behaviour

Run `nx sync` afterwards. It limits Tailwind's scan to the app's own files and adds the `@source`
lines for the libraries the app depends on to `src/tailwind.css`, neither of which this generator
does (see the
[`tailwind-sync` generator](../../../../../../tailwind/plugin/src/lib/generators/sync/README.md)). An
app whose Tailwind import is in another stylesheet is not covered.

Nx runs the schematic against the whole workspace, then writes back every project whose
configuration differs from the original. A run can therefore also rewrite the `project.json` of
projects other than the app, as well as `package.json` and `pnpm-lock.yaml`. Review `git diff` after
a run.

The schematic adds `@tailwindcss/postcss` and `postcss` at its own version ranges, which may differ
from the installed `tailwindcss`. Keep the three Tailwind packages on the same minor version.

The `tailwind` schematic is marked internal by `@schematics/angular`. After an Angular upgrade, run
the generator once to check it still works.
