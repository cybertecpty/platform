# `ng-pwa` generator

Sets up an existing Angular app as a Progressive Web App (PWA), wrapping the `pwa` schematic of
`@angular/pwa`.

## What it does

The schematic writes, for the app named by `--project`:

- `manifest.webmanifest`, with the app's name as `name` and `short_name`, `display: standalone`, and
  the icon list.
- Eight placeholder icons, from 72×72 to 512×512. They are Angular's generic icons: replace them.
- A `<link rel="manifest">` in the `index.html` of each build target, and a `<noscript>` message if
  the page has none.
- A service worker: `ngsw-config.json`, `provideServiceWorker(...)` in the app config, and the
  `serviceWorker` build option. `@angular/service-worker` is added to `package.json`.

The manifest and icons go in the app's `public` folder, or in `src/assets` when the app has one.

The generator then formats the files it wrote, unless `--skipFormat` is set.

## Usage

```sh
nx g @cybertecpty/angular-plugin:ng-pwa --project={app}
```

## Options

- `project` — the name of the app project to set up as a PWA. Required, and prompted for when it is
  missing. It must be a `projectType: "application"` project built with the Angular application
  builder.
- `skipFormat` — skip formatting the generated files. Defaults to `false`.

## Prerequisite

`@angular/pwa` must be installed in the workspace: run `nx add @angular/pwa` first. The generator
neither checks for the package nor installs it.

## Known behaviour

Nx runs the schematic against the whole workspace, then writes back every project whose
configuration differs from the original. A run can therefore also rewrite the `project.json` of
projects other than the app: adding a `$schema` line, reordering keys, and replacing a
`{projectRoot}` token with the literal path. Review `git diff` after a run.
