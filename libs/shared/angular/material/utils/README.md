# angular-material-utils

Angular Material helpers that a library of any type can use.

## SVG icons

A shared component registers the icons it needs, so an app has nothing to set up for it. Call
`registerMatSvgIcons` in an injection context, such as the component's constructor.

```ts
import { registerMatSvgIcons } from '@cybertecpty/angular-material-utils';
import search from '@material-symbols/svg-400/outlined/search.svg' with { loader: 'text' };

export class GameFilter {
  constructor() {
    registerMatSvgIcons({ 'ct-search': search });
  }
}
```

- Prefix the names with `ct-`. The registry is shared, and the last registration of a name wins.
- The markup is trusted as-is: pass only files from the repository or a package.
- Importing this library gives a project the type of an `.svg` import.

An app registers its own icons with `withMatSvgIcons` from `angular-material-core`.

## Running unit tests

Run `nx test angular-material-utils`.
