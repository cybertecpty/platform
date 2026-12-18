# angular-utils

Helpers that feature libraries and applications share without depending on application-level
setup. Logger, app config and platform helpers live in `angular-logging-utils`,
`angular-config-utils` and `angular-platform-utils`.

## Provider features

`AngularProviderFeature` is the shape of a `withX()` feature, a `kind` and its `providers`, in the
style of `provideRouter(routes, ...withX())`. `mapFeaturesToProviders` flattens a list of features
into one provider list.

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

## Running unit tests

Run `nx test angular-utils` to execute the unit tests via [Vitest](https://vitest.dev/).
