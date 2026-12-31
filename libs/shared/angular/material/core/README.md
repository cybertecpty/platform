# angular-material-core

Configures Angular Material for an app: default component options and SVG icons.

## Usage

Call `provideMaterial` in the app config with the features the app needs.

```ts
import { provideMaterial, withMatCardOpts, withMatSvgIcons } from '@cybertecpty/angular-material-core';
import { appIcons } from './app-icons';

export const appConfig: ApplicationConfig = {
  providers: [provideMaterial(withMatCardOpts({ appearance: 'outlined' }), withMatSvgIcons(appIcons))]
};
```

There is a `withMat…Opts` feature for the card, dialog, form field, paginator, progress bar and
snack bar.

The library does not style the app. The app defines its own theme (`mat.theme`) and loads its own
fonts.

## SVG icons

Import each icon's markup, collect the icons in an object and pass it to `withMatSvgIcons`.

```ts
// app-icons.ts
import home from '@material-symbols/svg-400/outlined/home.svg' with { loader: 'text' };

export const appIcons = { home };
```

Use the object's key as the icon's name:

```html
<mat-icon svgIcon="home" />
```

- Icons are Material Symbols from `@material-symbols/svg-400`. No icon font is loaded, so
  ligatures such as `<mat-icon>home</mat-icon>` show the text.
- The markup is trusted as-is: pass only files from the repository or a package.
- Importing this library gives a project the type of an `.svg` import. Tests read it as markup
  through the plugin in `vitest.base.mts`.

## Running unit tests

Run `nx test angular-material-core`.
