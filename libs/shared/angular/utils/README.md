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

## App config

`AppConfigStore` is a root-provided signal store that holds the application's settings, which the
application registers with `provideAppConfig` from `angular-core`. It exposes `appName`, `appCode`,
`api` (`baseUrl` and `pathPrefix`) and `release`, which is the release manifest or `null`.

```ts
private readonly config = inject(AppConfigStore);
protected readonly version = computed(() => this.config.release()?.version ?? 'unknown');
```

- **It throws without `provideAppConfig`.** The store starts from the `APP_CONFIG` token, which only
  that function provides.
- **`setRelease` is the only way to change it.** `withReleaseManifest` calls it once at startup,
  and every other setting stays as provided.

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

## Viewport

`ViewportStore` is a root-provided signal store for the viewport size. It exposes `width`, `height`
and `size`, plus `aspectRatio`, `orientation` and `ready` (both dimensions are above zero). Tailwind
breakpoints come as `isSm`, `isMd`, `isLg`, `isXl`, `is2xl` and `isBase` (below `sm`), `matches`, and
`activeBreakpoint`, which is the highest matched breakpoint or `'base'`.

```ts
private readonly viewport = inject(ViewportStore);
protected readonly compact = computed(() => !this.viewport.isMd());
```

- **Size comes from the CDK `ViewportRuler`.** It listens to window `resize` and `orientationchange`
  only, so a mobile browser's collapsing URL bar does not update the store.
- **SSR reports 0x0.** The store is `ready()` only in the browser, so every breakpoint flag is false
  and `isBase()` is true on the server. Don't use it to shape server-rendered markup, to avoid
  hydration mismatches.
- **Override the breakpoints** with `provideMediaBreakpoints({ sm, md, lg, xl, '2xl' })`. The default
  is `DEFAULT_BREAKPOINTS`, the Tailwind defaults.

## `withStateLogger`

Logs every state change of a signal store at `debug`, through a `Logger` scoped to the store name.

```ts
const CartStore = signalStore(
  { providedIn: 'root' },
  withStateLogger('Cart'),
  withState({ items: [] as string[] })
);
```

Output is off by default. Switch it on with `DEBUG=cart:*` in Node, or `localStorage.debug = 'cart:*'`
in the browser (see `@cybertecpty/logging-utils`).

State is logged as-is unless the store says otherwise. Name the top-level fields to leave out
(`omit`) or to show as `[REDACTED]` (`mask`), and their values never reach the logger or any
transport:

```ts
withStateLogger('Session', { omit: ['token'], mask: ['email'] });
```

Only top-level fields are matched, and naming a field the store does not have throws when the
store is created, so a typo cannot leak a value. A store that passes no options logs its whole state.

## Running unit tests

Run `nx test angular-utils` to execute the unit tests via [Vitest](https://vitest.dev/).
