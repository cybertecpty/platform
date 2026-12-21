# angular-config-core

Application-level config setup, provided once in the application config.

Add `provideAppConfig` with the app's settings, followed by any features. Read the result with
`AppConfigStore` from `angular-config-utils`.

```ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideAppConfig(
      { api: { baseUrl: null, pathPrefix: '/api' }, appCode: 'GS', appName: "Gamer's Source" },
      withReleaseManifest()
    )
  ]
};
```

| Setting          | Meaning                                                                                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `appName`        | Required. The application's display name.                                                                                                                        |
| `appCode`        | A two or three letter or digit code that prefixes log messages and other identifiers. Upper-cased, and the first three letters and digits of `appName` if unset. |
| `api.baseUrl`    | An absolute HTTP or HTTPS URL for the API, or `null` for the app's own origin.                                                                                   |
| `api.pathPrefix` | The path every API request starts with, such as `/api`, or `null`.                                                                                               |
| `release`        | The release manifest. Leave it unset and let `withReleaseManifest()` fill it in.                                                                                 |

- **It validates when you call it.** A `baseUrl` that is not an absolute HTTP or HTTPS URL throws
  from `provideAppConfig`, so a relative `baseUrl` such as `/api` belongs in `pathPrefix`. An
  `appCode` that is not two or three letters or digits throws too, so pass one when `appName` has
  too few letters or digits to derive it.
- **It normalizes.** Trailing slashes are removed from `baseUrl`, `pathPrefix` gets a leading slash
  and no trailing one (a prefix of only slashes is unset), and `appCode` is trimmed and
  upper-cased.
- **The config is frozen.** The root, `api` and `release` cannot be changed. `AppConfigStore` is the
  one place the app changes it, and only `release`.

## Features

| Feature                 | Effect                                                                   |
| ----------------------- | ------------------------------------------------------------------------ |
| `withAppNameTitles()`   | Sets the document title to the route's `title` followed by the app name. |
| `withReleaseManifest()` | Loads `release-manifest.json` into the config's `release`.               |

- **`withAppNameTitles`** replaces the router's `TitleStrategy`, so a route with `title: 'Games'`
  sets the document title to `Games | Gamer's Source`. A route whose `title` is a `ResolveFn` works
  the same, and a navigation where no route sets a title gets the app name alone. The app also
  needs `provideRouter`; without it the feature has no effect.

- **`withReleaseManifest`** fetches the manifest at startup, bypassing the HTTP cache. It reads
  `release-manifest.json` relative to the document's base URL (`injectBaseUrl()` from `angular-utils`, the same base `Url`
  resolves against), so an app served under a
  sub-path finds its own manifest. On the server platform it makes no request. A manifest
  that is missing, unreachable, invalid or slower than five seconds leaves `release` as `null` and
  logs a warning when a `Logger` is provided. It never blocks startup.
- **The app has to serve the manifest.** The `release` generator writes `release-manifest.json` at
  the project root, so add it to the build target's `assets`. A PWA also needs a `dataGroups` entry
  for `/release-manifest.json` with the `freshness` strategy in `ngsw-config.json`, or the service
  worker can serve a stale version after an update.

## API interceptor

`withApiInterceptor()` registers the API interceptor in the app's single `provideHttpClient` call:

```ts
provideHttpClient(withApiInterceptor());
```

It handles only requests that `angular-data-access` has marked (`Api` and `apiResource`). For those it prefixes the path with the API
`baseUrl` and `pathPrefix` from the app config, turns a failure into an `ApiError` (ADR 0024) and
logs it with its `traceId`: a warning below status 500, an error for 500 and above and for status
`0`. Other requests pass through unchanged.

- **It needs `provideAppConfig`.** It reads the API settings from `AppConfigStore`, so an app that
  registers the interceptor without `provideAppConfig` fails on its first API request with no
  provider for `APP_CONFIG`.
- **It logs when a `Logger` is provided.** Without `provideLogger` it still works and logs nothing.

## Running unit tests

Run `nx test angular-config-core` to execute the unit tests via [Vitest](https://vitest.dev/).
