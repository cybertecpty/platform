# 27. Angular Material: self-hosted fonts and imported SVG icons

- Status: accepted
- Date: 2026-12-31
- Deciders: djmcgrath
- Implemented by: issue #594 (`angular-material-core` and `gamers-source`)

## Context and problem statement

Angular apps here use Angular Material for UI components, configured through `provideMaterial`
from `angular-material-core`. This record covers how an app gets Material's font and its icons. It
does not compare Angular Material with other component libraries.

Material's default setup links Roboto and an icon font from Google Fonts. The apps are PWAs, which
should render offline, and should ship only the assets they use.

## Decision drivers

- The app renders offline.
- An app ships only the icons it uses.
- A missing or misspelled icon is easy to notice.
- No list of icon names that has to be kept beside the code that uses them.

## Considered options

1. **Google Fonts links, cached by the service worker.** Rejected: on a first visit the fonts can
   load before the service worker controls the page. Caching them this way was not tried.
2. **A self-hosted icon font.** Rejected: one static style of the whole Material Symbols set is
   about 300 KB, whatever the app uses.
3. **A self-hosted icon font cut down to chosen icons.** Rejected: it needs a list of names per app
   and an extra build step, and a stale list is easy to miss.
4. **SVG files served as assets (`addSvgIcon` with a URL).** Rejected for now: it needs asset and
   service worker configuration, and a wrong path fails only at runtime.
5. **An SVG sprite (`addSvgIconSet`).** Rejected for now: something has to build the sprite from a
   list.
6. **SVG markup imported into the bundle.** **(chosen)**

## Decision outcome

Chosen option: **6**, with Roboto self-hosted from `@fontsource/roboto`.

### Locked parameters

- **Font:** the app loads Roboto 400, 500 and 700, the weights the Material theme uses, and its
  service worker prefetches the Latin files.
- **Icons:** Material Symbols from `@material-symbols/svg-400`, imported with
  `with { loader: 'text' }` and registered by `withMatSvgIcons`. Templates use
  `<mat-icon svgIcon="name" />`. No icon font is loaded.
- **Types:** `angular-material-core` declares the type of an `.svg` import for every project that
  imports it.
- **Tests:** Vite ignores the `loader` attribute, so `vitest.base.mts` loads `.svg` imports as text
  for every project.

## Consequences

- `<mat-icon>name</mat-icon>` shows the text, not an icon.
- Each icon is imported and listed before use, and adds to the JavaScript bundle.
- Reconsider option 4 if an app needs hundreds of icons, or icon names that come from data.

## Deferred: icons that shared components register themselves

No shared component needs an icon yet, so apps register every icon. When one does:

- Export a `registerMatSvgIcons` function, which `withMatSvgIcons` also calls, and call it from the
  component's constructor. The component then works with no setup in the app.
- Prefix the icon names: the registry is shared, and the last registration wins.
- Once an app needs to replace one of those icons, have `withMatSvgIcons` also provide its icons
  through an injection token, and have `registerMatSvgIcons` prefer them.

## Amendment (2027-01-01): shared components register their icons

Built with issue #601, as the deferred section above described, for the first shared component that
needs icons, `MatSearchField` in `angular-material-ui`:

- `registerMatSvgIcons` lives in `angular-material-utils`, not `angular-material-core`: a `type:ui`
  library may not depend on a `type:core` one (ADR 0004). `withMatSvgIcons` calls it.
- `angular-material-utils` now declares the type of an `.svg` import, which replaces the "Types"
  parameter above. Importers of `angular-material-core` still get it.
- `MatSearchField` calls it from its constructor, with the names `ct-search` and `ct-close`.

Letting an app replace those icons, through an injection token, is still deferred.

The dev server pre-bundles packages and ignores the `loader` attribute, which gives an icon a data
URL and fails at runtime. An app's `serve` target therefore excludes `@material-symbols/svg-400`
under `prebundle`.

## More information

- [`angular-material-core` README](../../libs/shared/angular/material/core/README.md)
- [Angular Material: icon](https://material.angular.dev/components/icon/overview)
