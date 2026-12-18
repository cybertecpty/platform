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
