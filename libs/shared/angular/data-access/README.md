# angular-data-access

Angular data-access utilities shared across applications.

## Api

`Api` is a thin wrapper over `HttpClient` that sends requests to the application's API server. It
takes an API path (not a full URL) and marks the request as an API request.

```ts
const api = inject(Api);

api.get<User>('/users/42');
api.post<User>('/users', { name: 'Jane' });
```

It provides `delete`, `get`, `patch`, `post` and `put`, each returning the JSON response body.

The URL prefix, the error normalization and the logging come from the API interceptor, which the
app registers with `withApiInterceptor()` from `angular-config-core` (see its README). Without it
`Api` sends the bare path and a failure errors with an `HttpErrorResponse`.

With the interceptor, a failed request errors with an `ApiError` (ADR 0024), never an
`HttpErrorResponse`. A problem details response passes through; anything else (a gateway's HTML
page, a network failure with status `0`) becomes a fallback with the same members. Narrow a caught
value with `isApiError`:

```ts
api.get<User>('/users/42').subscribe({
  error: (error: unknown) => {
    if (isApiError(error)) {
      console.log(error.status, error.traceId);
    }
  }
});
```

## Reactive reads

`apiResource` creates an `httpResource` marked as an API request, so it gets the same URL prefix,
errors and logging as the `Api` methods. It takes the same arguments as `httpResource`: an API path
or a request object, and options. Call it in an injection context, and use `Api` for a request
that changes something.

```ts
readonly orders = apiResource(() => `/orders?status=${this.status()}`);
```

This library is the only code that marks a request, through `withApiContext`, which is not
exported. It exports the `API_REQUEST` token that the interceptor in `angular-config-core` reads.

## Running unit tests

Run `nx test angular-data-access` to execute the unit tests.
