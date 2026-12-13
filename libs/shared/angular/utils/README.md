# angular-utils

Helpers that feature libraries and applications share without depending on application-level
setup. The application-level logger setup lives in `angular-core`.

## Logger

`injectLogger` returns a `Logger` scoped to the class or area that uses it:

```ts
private readonly logger = injectLogger('InvoiceService'); // namespace: billing:invoice-service
```

It takes a string, not `MyClass.name`, because a minified build renames classes. The scope is added
to the application's root namespace and kebab-cased. It throws when no `Logger` is provided, which
means `provideLogger` is missing from the application config.

To instrument a lazy-loaded feature, use Angular's `provideEnvironmentInitializer` in the route's
`providers`. It runs when the route loads, and it can `inject()` a service only that route
provides:

```ts
export const checkoutRoutes: Routes = [
  {
    path: '',
    providers: [
      CheckoutStore,
      provideEnvironmentInitializer(() => {
        const logger = injectLogger('Checkout');
        inject(CheckoutStore).transitions$.subscribe(t => logger.debug('transition', t));
      })
    ],
    children: [
      /* ... */
    ]
  }
];
```

## Provider features

`AngularProviderFeature` is the shape of a `withX()` feature, a `kind` and its `providers`, in the
style of `provideRouter(routes, ...withX())`. `mapFeaturesToProviders` flattens a list of features
into one provider list.

## Platform

`Platform` reports where the app runs: `isBrowser` and `isServer`, the lower-cased `userAgent`, and
`isAndroid`, `isIOS`, `isChrome`, `isEdge`, `isFirefox` and `isSafari`, plus `isMobile`, `isDesktop`
and a `platformLabel` (`server`, `ios`, `android` or `browser`). `setUserAgent()` overrides the user
agent, mainly for tests, and is the only way to change it.

```ts
private readonly platform = inject(Platform);
```

- **SSR needs a provider.** On the server the user agent comes from `PLATFORM_USER_AGENT`, which
  defaults to an empty string, so every detection flag is false until the application registers
  `providePlatformUserAgent` from `angular-core`.
- **Server and browser can disagree.** An iPad in desktop mode sends a Macintosh user agent, and only
  the browser's touch-point count tells it apart, so `isIOS` is false for it on the server. Use the
  flags in the browser, or behind `isBrowser()`, rather than to shape server-rendered markup, to
  avoid hydration mismatches.

## Url

`Url` builds and checks same-origin URLs:

- `buildUrl` returns an absolute `URL` on the current origin from a route string or router link
  parameters. It throws when a route string resolves to another origin.
- `isFullUrl` is true for an absolute URL on the current origin.
- `toNavigationRoute` turns a same-origin absolute URL into link parameters, fragment and query
  parameters for the router. It returns `null` and logs a warning for anything else.

## Running unit tests

Run `nx test angular-utils` to execute the unit tests via [Vitest](https://vitest.dev/).
