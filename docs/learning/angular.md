# Angular study guide

Reading material for learning Angular and RxJS. It is not a rule file and agents do not need to
load it. The examples are generic and are not tied to any particular codebase, so they stay correct
as code changes. It follows the same conventions as `dotnet.md` in this folder. Language features
are in `typescript.md`.

## How entries are written

- **By topic, not by date.** Add to an existing topic before starting a new one.
- **One entry per concept:** what it is in a sentence or two, why it is used, a short generic
  example, then a few "Check yourself" questions. The answers are folded away so you can cover them
  and test recall.
- **Generic examples only.** Use made-up types such as `Order` or `Product`. Do not quote or link to
  a specific project's code, files or decision records.
- **Plain language.** Say which Angular version introduced a feature when that helps you date it.
- **Mark anything unverified.** Say so, instead of stating it as fact.

## Angular and RxJS

### `HttpClient` already sets the JSON headers

`HttpClient` sends `Accept: application/json, text/plain, */*` by default, and sets
`Content-Type` from the body:

- an object, array, number or boolean body is sent as `application/json`;
- a string body is sent as `text/plain`;
- a `FormData` or `Blob` body is left to the browser, which adds the right type, including the
  multipart boundary.

So adding a hardcoded `Content-Type: application/json` is unnecessary and breaks `FormData`
uploads. The only reason to add anything is a stricter `Accept: application/json`, so a server that
can only answer another type replies `406`.

**Check yourself**

<details>
<summary>Why would a hardcoded <code>Content-Type</code> break a file upload?</summary>

A multipart upload needs a boundary value in the header, which only the browser knows. Overriding
the header drops it and the server cannot parse the body.

</details>

### Testing `HttpClient` code

`provideHttpClientTesting()` swaps the real network for an `HttpTestingController`:

```ts
TestBed.configureTestingModule({
  providers: [provideHttpClient(), provideHttpClientTesting()]
});
const http = TestBed.inject(HttpTestingController);

service.load().subscribe();

const request = http.expectOne('/orders');

// Then settle that one request in exactly one of these ways:
request.flush([{ id: 1 }]); // answer it
request.flush(null, { status: 500, statusText: 'Server Error' }); // fail it
request.error(new ProgressEvent('error')); // no response at all
```

- **`expectOne`** asserts that exactly one matching request was made, and returns it.
- **`flush`** answers it with a body and optional status. **`error`** simulates a network failure
  (status `0`).
- **`verify()`** in `afterEach` fails the test if a request was made that the test never expected.
- To check logging that happens through a service's own injected logger, spy on the logger class's
  prototype (`vi.spyOn(Logger.prototype, 'error')`) before the service is created, because the
  service holds its own instance.

**Check yourself**

<details>
<summary>What does <code>verify()</code> catch?</summary>

A request that was sent but never matched by an `expectOne` or `match`, which usually means the
code made a call the test did not know about.

</details>

### Handling errors in RxJS

An observable's error channel is untyped, so a caught error is `unknown`. To turn one error into
another, `catchError` returns a new observable, and `throwError` creates one that errors:

```ts
this.http.get('/orders').pipe(
  catchError((error: unknown) =>
    error instanceof HttpErrorResponse ? throwError(() => toAppError(error)) : throwError(() => error)
  )
);
```

`throwError` takes a **factory** (`() => error`), not the error itself, so the error is created per
subscription. Callers then narrow what they receive with a type guard.

**Check yourself**

<details>
<summary>Why does <code>throwError</code> take a function?</summary>

So each subscriber gets a fresh error, created when it subscribes, instead of one shared instance
created up front.

</details>

### Interceptor order and the error path

Functional interceptors registered with `withInterceptors([a, b])` run in that order on the
request: `a`, then `b`, then the backend. The response, and any error, travels back the other way,
so `b` sees it first. An interceptor that rewrites errors therefore only changes what the
interceptors registered **before** it see:

```ts
provideHttpClient(withInterceptors([auth, normalizeErrors, logging]));
// request:  auth -> normalizeErrors -> logging -> backend
// an error: logging sees the raw HttpErrorResponse,
//           normalizeErrors replaces it, auth sees the replacement
```

Calling `provideHttpClient` twice in one injector does not replace the first call's interceptors:
they merge, in registration order, and the same function registered by both calls runs once. (I
checked this on Angular 22.2 with a throwaway test. The HTTP backend is a single provider, so the
later call may win there; I did not test that.)

**Check yourself**

<details>
<summary>An interceptor turns every <code>HttpErrorResponse</code> into an <code>AppError</code>. Which other interceptors see the <code>AppError</code>?</summary>

The ones registered before it in the `withInterceptors` list. Errors travel back through the list in
reverse, so those registered after it see the raw `HttpErrorResponse` first.

</details>

### Marking a request with `HttpContextToken`

A request carries an `HttpContext`, a bag of typed values keyed by `HttpContextToken`. An
interceptor reads it to decide whether a request is its concern, which keeps it from touching
unrelated requests such as static assets:

```ts
const SKIP_AUTH = new HttpContextToken<boolean>(() => false); // the default when not set

http.get('/public', { context: new HttpContext().set(SKIP_AUTH, true) });

const authInterceptor: HttpInterceptorFn = (req, next) =>
  req.context.get(SKIP_AUTH) ? next(req) : next(addToken(req));
```

`HttpContext.set` mutates the context and returns it. A helper that marks a context the caller
passed in would change the caller's object, so copy it first:

```ts
function withSkipAuth(context = new HttpContext()): HttpContext {
  const copy = new HttpContext();

  for (const token of context.keys()) {
    copy.set(token, context.get(token));
  }

  return copy.set(SKIP_AUTH, true);
}
```

**Check yourself**

<details>
<summary>Why copy the caller's <code>HttpContext</code> before calling <code>set</code>?</summary>

`set` mutates the context it is called on. Without the copy, the caller's own context would carry
the token afterwards, and reusing it for another request would mark that request too.

</details>

### `httpResource` for reactive reads

`httpResource` runs a request again whenever the signals its request function reads change, and
exposes the result as signals:

```ts
readonly status = signal('open');
readonly orders = httpResource<Order[]>(() => '/orders?status=' + this.status());

// orders.value(), orders.isLoading(), orders.error()
```

It goes through `HttpClient`, so interceptors apply. The request object takes a `method` and a
`body`, but a resource refetches and cancels on its own, which is wrong for an action that changes
something, such as creating an order. Do those with `HttpClient` when the user acts. Create it in
an injection context (a field initializer or constructor), and note that `error()` is typed
`unknown`, so narrow it before reading members.

The advice about mutations, and that a request function returning `undefined` leaves the resource
idle, come from the Angular docs as I recall them. I did not check them against the installed
version.

**Check yourself**

<details>
<summary>Why use <code>HttpClient</code> instead of <code>httpResource</code> to create an order?</summary>

A resource is reactive: it can fire when its signals change and may cancel an in-flight request.
A creation should run exactly once, when the user asks for it.

</details>
