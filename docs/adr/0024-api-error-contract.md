# 24. API error contract: one problem-details shape, enforced on both sides

- Status: proposed
- Date: 2026-12-19
- Deciders: djmcgrath
- Implemented by: issue #471 (backend problem-details setup and contract test) and issue #469
  (frontend `Api` service with error normalization)
- Amends: ADR 0020 (its "Errors" section and the "Nothing enforces the conventions" risk);
  it carries a 2026-12-19 amendment pointing here

## Context and problem statement

ADR 0020 settles that every error is an RFC 9457 problem details document, with an `errors` map
keyed by parameter for validation failures. It does not say how that is guaranteed, and the API
does not meet it yet. Today an unknown id, a malformed id (the `{collectionId:guid}` route
constraint) and an unmapped path all return a bodiless `404`. An unhandled exception returns an
empty `500` in Production and the developer exception page in Development. Binding failures differ
by environment (`ThrowOnBadRequest`). There is no validation yet. The API is Minimal APIs, so
MVC's `[ApiController]` behaviour does not apply.

The frontend's `Api` service (issue #469) needs one error shape to handle, and a developer
debugging a failed request needs an id that finds the matching server log entry. Errors that never
reach the backend (a gateway's HTML `502`, a network failure with status `0`) can never conform, so
the frontend must normalize them.

## Decision drivers

- **One shape for callers.** Frontend code handles a single error type.
- **Debuggable from the client.** A failed request yields an id that finds the server-side trace.
- **Follow the standard and the framework.** Prefer RFC 9457 members and what ASP.NET Core emits.
- **A guarantee, not a convention.** A test checks the shape, and the client normalizes what the
  backend cannot control.
- **Leak nothing.** Error bodies never carry stack traces, exception messages or internal paths,
  in any environment.

## Considered options

1. **Rely on ASP.NET Core's defaults and a convention.** Rejected: default error shapes differ by
   failure class and by environment, and nothing would catch a hand-rolled error.
2. **A custom envelope, or a custom `errors` array of items.** Rejected: it replaces what the
   framework emits with custom code, and the per-item machine-readable code it would buy is not
   needed yet. If that need arrives, it amends this ADR.
3. **ADR 0020's problem details and `errors` map, made uniform by one backend setup, checked by a
   contract test, and normalized by the frontend.** **(chosen)**

## Decision outcome

Chosen option: **3**.

### Locked parameters

- **Media type:** `application/problem+json`.
- **Shape:**

  | Member     | Meaning                                                                             |
  | ---------- | ----------------------------------------------------------------------------------- |
  | `type`     | Identifies the error class. Defaults to ASP.NET Core's RFC 9110 URI for the status. |
  | `title`    | Short summary, the same for every occurrence of `type`.                             |
  | `status`   | The HTTP status code, repeated from the response.                                   |
  | `detail`   | Human-readable explanation of this occurrence. Optional.                            |
  | `instance` | The request path, no query string. Set in `CustomizeProblemDetails`.                |
  | `traceId`  | The 32-hex W3C trace id. It identifies the occurrence.                              |
  | `errors`   | Validation failures only: a map from request member name to its list of messages.   |

  `errors` is an extension. Its map shape comes from ADR 0020 and ASP.NET Core, not RFC 9457.
  Keys are the member names as declared in C#, so PascalCase (`Name`), nested with `.` and `[n]`
  (`Items[0].Name`). An error about the whole object has the empty key (`""`). The contract test
  checks both: ASP.NET Core does not apply the JSON naming policy to these keys.

- **`type` values.** An application-specific error class gets its own absolute URI under the
  prefix `urn:platform:problem:`, listed in one C# constants class (`ApiProblemTypes`). Clients
  branch on those, and on `status` otherwise. The frontend's client-only types use
  `urn:problem:`, so the two never collide.
- **`traceId`** is `Activity.Current?.TraceId.ToHexString()`, falling back to
  `HttpContext.TraceIdentifier`, set in `CustomizeProblemDetails` so it overrides ASP.NET Core's
  default (which is the full `Activity.Id`). Server logs carry it through logging scopes.
- **No internals in any member.** No stack traces, exception messages or SQL, in every
  environment. `UseExceptionHandler` runs in every environment, so the developer exception page
  never sees an exception.
- **Backend pipeline**, in order: `UseExceptionHandler()`, then `UseStatusCodePages()`, then the
  rest, with `AddProblemDetails` and `CustomizeProblemDetails`.
  - A plain `UseExceptionHandler()` writes the `500` body. An `IExceptionHandler` exists only to
    map a known exception to a 4xx, and it writes through `IProblemDetailsService.TryWriteAsync`,
    never directly. It also logs the exception, because .NET 10 stops logging an exception an
    `IExceptionHandler` reports as handled.
  - `ExceptionHandlerOptions.StatusCodeSelector` maps `BadHttpRequestException` to its
    `StatusCode` and everything else to `500`. `RouteHandlerOptions.ThrowOnBadRequest` is `true` in
    every environment, so malformed JSON and a wrong `Content-Type` take one path.
  - Validation uses .NET 10's Minimal API validation (`AddValidation()` with DataAnnotations on
    request types), which returns `HttpValidationProblemDetails`. The project that maps the
    validated endpoints calls `AddValidation()` itself and declares the request types `public`:
    the source generator that finds them runs per compilation, and without both a request is
    accepted unvalidated, with no error. `AddApiErrors` therefore does not call it.
  - Problem responses are declared once, on the host's parent route group that every endpoint
    library maps onto (`ProducesApiProblems()`), not per endpoint and not in each library. The group
    declares a `400` validation problem and a `500` problem. The `400` stays on the group even though
    an endpoint with nothing to bind never returns it: a bad query value or body can reach any
    endpoint that binds input, and a missing declaration is worse than an extra one.
  - The setup is a pair of extension methods in a backend library that the host calls, so the host
    stays thin (ADR 0017) and its tests need no reference to `type:app` (ADR 0004).
- **Contract test.** It builds a `WebApplication` on `TestServer` with test-only endpoints that
  return a bare `404`, return `Results.Unauthorized()`, fail validation, receive malformed JSON,
  receive a wrong `Content-Type`, and throw. It also hits an unmapped path and a wrong method. For
  each it asserts `Content-Type: application/problem+json`, `status` equal to the response status,
  and `type`, `title`, `instance` and `traceId`. It runs in the Production environment. This test
  is the guarantee.
- **Frontend.** `ApiError` is a hand-written type in a `type:types` library (not under
  `generated/`), matching the table above, with `traceId` optional. Normalization happens in an
  `HttpInterceptorFn` in `angular-config-core`, registered with `withApiInterceptor()` in the app's
  one `provideHttpClient` call. It needs the app config, which is why it lives beside
  `provideAppConfig`. `Api` and an `httpResource` both go through `HttpClient`, so one interceptor
  covers both.
  - **Opt-in:** the interceptor only handles a request that carries the `API_REQUEST` context
    token. `angular-data-access` is the only code that sets it, on the methods of `Api` and on
    the `httpResource` that `apiResource` creates. A request for a static asset or a manifest
    keeps its URL and its error.
  - **What it does:** it prefixes the path with the API base URL and path prefix, and turns a
    failure into an `ApiError`. A problem details response passes through. When the response is
    not `application/problem+json` or lacks the required members (a gateway error), it
    synthesizes a fallback with the real status, the status phrase as `title`, and the same
    status-to-`type` mapping as the backend. A request that got no HTTP response (status `0`)
    gets a client-only `type` (`urn:problem:network-error`), `status: 0` and no `traceId`. A
    success status whose body `HttpClient` could not read (an HTML page served with `200`) gets
    `urn:problem:invalid-response` and keeps its status.
  - **Logging:** a failure is logged through `Logger` (ADR 0021) when one is provided, including
    `traceId`.
- **Other status classes.** `405` and `415` get a body from status-code pages only when the
  response body is empty. A rate limiter, if added, sets `RejectionStatusCode` to `429`. `401` and
  `403` wait for authentication (ADR 0020, Open). A client abort (`499`) is not an error body the
  client sees, so it is outside the contract.
- **Retries**, if any, run on the normalized error, only for idempotent methods and for status
  `0`, `502`, `503` and `504`.

### Open, each with a trigger for deciding

- **CORS.** The API has no CORS setup, and the frontend reaches it through a same-origin proxy in
  development, so nothing needs it today. Decide with the first deployment that serves the
  frontend and the API from different origins. That change adds a contract-test case that an error
  response from an allowed origin carries the same CORS headers as a success, because a browser
  hides an error response without them and the client sees only status `0`. Whether the client
  also sends a `traceparent` header (so a request that got no problem body still has a trace id)
  is decided then.

## Consequences

### Positive

- Callers handle one error type and branch on `type` and `status`.
- `traceId` takes a bug report to the server-side trace.
- Most of the backend behaviour is framework configuration, not custom code, and the same request
  gets the same response in every environment.
- Field errors are a direct lookup (`errors['Email']`).

### Negative / risks

- **A message has no machine-readable code**, so a client cannot translate or branch on one
  specific validation failure without matching its text. Adding codes later changes the `errors`
  shape and is a breaking change. All server text is English.
- **Backend logging is undecided** (ADR 0021 covers TypeScript only). Until it is, `traceId`
  finds a log entry only if logging scopes are on.
- **A new error class needs a `type` constant and a contract-test case.**
- **The frontend fallback hides infrastructure detail.** A gateway failure shows only its status.
- **A cross-origin error without CORS headers reaches Angular as status `0`** with no body. This
  only applies once a cross-origin deployment exists (see Open). The contract test covers the
  API's own responses, not a proxy's.

## More information

- ADR 0004 (`nx-module-boundaries`) and ADR 0017 (`dotnet-backend`): test placement and the thin
  host; ADR 0017 also covers the generated TypeScript client.
- ADR 0020 (`rest-api-conventions`): the problem-details decision this ADR amends.
- ADR 0021 (`logging`): the frontend `Logger`.
- RFC 9457 (Problem Details for HTTP APIs) and RFC 9110 (HTTP Semantics).
