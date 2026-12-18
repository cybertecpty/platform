# angular-platform-utils

`Platform` reports where the app runs: `isBrowser` and `isServer`, the lower-cased `userAgent`, and
`isAndroid`, `isIOS`, `isChrome`, `isEdge`, `isFirefox` and `isSafari`, plus `isMobile`, `isDesktop`
and a `platformLabel` (`server`, `ios`, `android` or `browser`). `setUserAgent()` overrides the user
agent, mainly for tests, and is the only way to change it.

```ts
private readonly platform = inject(Platform);
```

- **SSR needs a provider.** On the server the user agent comes from `PLATFORM_USER_AGENT`, which
  defaults to an empty string, so every detection flag is false until the application registers
  `providePlatformUserAgent` from `angular-platform-core`.
- **Server and browser can disagree.** An iPad in desktop mode sends a Macintosh user agent, and only
  the browser's touch-point count tells it apart, so `isIOS` is false for it on the server. Use the
  flags in the browser, or behind `isBrowser()`, rather than to shape server-rendered markup, to
  avoid hydration mismatches.

## Running unit tests

Run `nx test angular-platform-utils` to execute the unit tests via [Vitest](https://vitest.dev/).
