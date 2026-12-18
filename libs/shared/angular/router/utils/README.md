# angular-router-utils

`Url` builds and checks same-origin URLs:

- `buildUrl` returns an absolute `URL` on the current origin from a route string or router link
  parameters. It throws when a route string resolves to another origin.
- `isFullUrl` is true for an absolute URL on the current origin.
- `toNavigationRoute` turns a same-origin absolute URL into link parameters, fragment and query
  parameters for the router. It returns `null` and logs a warning for anything else.

## Running unit tests

Run `nx test angular-router-utils` to execute the unit tests via [Vitest](https://vitest.dev/).
