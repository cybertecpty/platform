# angular-platform-core

On the server, `Platform` in `angular-platform-utils` reads the request's user agent. Add
`providePlatformUserAgent` to the providers of the SSR application's `app.config.server.ts`:

```ts
export const serverConfig = mergeApplicationConfig(appConfig, {
  providers: [providePlatformUserAgent()]
});
```

It supplies the `user-agent` request header on the server and an empty string in the browser.

## Running unit tests

Run `nx test angular-platform-core` to execute the unit tests via [Vitest](https://vitest.dev/).
