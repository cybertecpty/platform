# angular-core

Application-level Angular setup, provided once in the application config.

## Logger

Add `provideLogger` with an app code, which becomes the root namespace (lower-cased), followed by
any features:

```ts
export const appConfig: ApplicationConfig = {
  providers: [provideLogger('billing', withRouterEventsLogging())]
};
```

Inject a scoped logger with `injectLogger` from `angular-utils`.

By default the logger writes to a `ConsoleTransport`, with every level enabled in dev mode. In
production only `warn` and `error` are logged until enabled through `localStorage.debug`; see
`logging-utils` for the pattern.

### Features

| Feature                     | Effect                                                             |
| --------------------------- | ------------------------------------------------------------------ |
| `withLoggerTransports(...)` | Replaces the default console transport with the ones given.        |
| `withRouterEventsLogging()` | Logs router navigation events under the `router-navigation` scope. |

- **`withLoggerTransports` replaces the default.** Pass a `ConsoleTransport` as well to keep console
  output. A transport you supply is not enabled for you in dev mode, so call `enableAll()` on it
  if you want that. Providing the feature twice keeps the last one.
- **`withRouterEventsLogging`** logs start and end at `info`, a cancelled navigation at `warn`, a
  failed one at `error` and a skipped one at `debug`. URLs are logged as navigated, query string
  and fragment included, so a transport that leaves the device must strip sensitive parameters
  itself.

## App config

Add `provideAppConfig` with the app's settings, followed by any features. Read the result with
`AppConfigStore` from `angular-utils`.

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

### Features

| Feature                 | Effect                                                      |
| ----------------------- | ----------------------------------------------------------- |
| `withReleaseManifest()` | Loads `/release-manifest.json` into the config's `release`. |

- **`withReleaseManifest`** fetches the manifest at startup, bypassing the HTTP cache. A manifest
  that is missing, unreachable, invalid or slower than five seconds leaves `release` as `null` and
  logs a warning when a `Logger` is provided. It never blocks startup.
- **The app has to serve the manifest.** The `release` generator writes `release-manifest.json` at
  the project root, so add it to the build target's `assets`. A PWA also needs a `dataGroups` entry
  for `/release-manifest.json` with the `freshness` strategy in `ngsw-config.json`, or the service
  worker can serve a stale version after an update.

## Platform user agent

On the server, `Platform` in `angular-utils` reads the request's user agent. Add
`providePlatformUserAgent` to the providers of the SSR application's `app.config.server.ts`:

```ts
export const serverConfig = mergeApplicationConfig(appConfig, {
  providers: [providePlatformUserAgent()]
});
```

It supplies the `user-agent` request header on the server and an empty string in the browser.

## `withStoreEventsLogging`

Logs every event dispatched through `@ngrx/signals/events` at `info`, under the `store-events`
scope, with the event type and payload. It is a provider feature, so pass it to `provideLogger`:

```ts
provideLogger('app', withStoreEventsLogging());
```

It needs the root `Logger` that `provideLogger` supplies, and it stops logging when the injector is
destroyed. Output is off by default; switch it on with `DEBUG=app:store-events:*` (see
`@cybertecpty/logging-utils`).

Payloads are logged as-is, with no redaction. Do not use it with a transport that leaves the device
if an event can carry secrets or personal data.

## Running unit tests

Run `nx test angular-core` to execute the unit tests via [Vitest](https://vitest.dev/).
