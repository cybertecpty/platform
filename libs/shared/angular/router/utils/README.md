# angular-router-utils

`Url` builds and checks URLs inside the app. It resolves them against the document's base URL
(`<base href>`, read with `injectBaseUrl()` from `angular-utils`), not the origin, so an app served
under a sub-path such as `/apps/gamers/` stays under it.

- `buildUrl` returns an absolute `URL` under the base href from a route string or router link
  parameters. A leading slash means the app root, so `/teams` gives `/apps/gamers/teams`. It throws
  when a route string resolves to another origin.
- `isFullUrl` is true for an absolute URL on the current origin and under the base path.
- `toNavigationRoute` turns such a URL into link parameters (relative to the base path, as the
  router expects), fragment and query parameters, so a URL from `buildUrl` round-trips. It returns
  `null` and logs a warning for anything else.

## Running unit tests

Run `nx test angular-router-utils` to execute the unit tests via [Vitest](https://vitest.dev/).
