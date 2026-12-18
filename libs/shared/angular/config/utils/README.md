# angular-config-utils

`AppConfigStore` is a root-provided signal store that holds the application's settings, which the
application registers with `provideAppConfig` from `angular-config-core`. It exposes `appName`,
`appCode`, `api` (`baseUrl` and `pathPrefix`) and `release`, which is the release manifest or `null`.

```ts
private readonly config = inject(AppConfigStore);
protected readonly version = computed(() => this.config.release()?.version ?? 'unknown');
```

- **It throws without `provideAppConfig`.** The store starts from the `APP_CONFIG` token, which only
  that function provides.
- **`setRelease` is the only way to change it.** `withReleaseManifest` calls it once at startup,
  and every other setting stays as provided.

## Running unit tests

Run `nx test angular-config-utils` to execute the unit tests via [Vitest](https://vitest.dev/).
