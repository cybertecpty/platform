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

### Page titles with `TitleStrategy`

A route's `title` is a string or a `ResolveFn`, and Angular's `TitleStrategy` decides what the
router does with the resolved value. To compose every page title the same way, such as adding the
site name, subclass `TitleStrategy` once instead of repeating the name in each route:

```ts
@Injectable()
class SiteTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const pageTitle = this.buildTitle(snapshot); // the route's own title, if any

    this.title.setTitle(pageTitle ? `${pageTitle} | Shop` : 'Shop');
  }
}

export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes), { provide: TitleStrategy, useClass: SiteTitleStrategy }]
};
```

```ts
const routes: Routes = [
  { path: 'orders', title: 'Orders', component: OrderList },
  { path: 'orders/:id', title: orderTitle, component: OrderDetail },
];

const orderTitle: ResolveFn<string> = route => `Order ${route.paramMap.get('id')}`;
```

A resolver fits a title that depends on the route, as `orderTitle` does. It only produces the value
for its own route, so it is the wrong place to add something every page shares. The strategy runs
after each successful navigation, and `buildTitle` has already resolved the `title` of the route,
which is why the strategy sees the finished string.

Not checked against the Angular docs: that a parent route's title is used when its child sets none,
and that the default strategy leaves the old title in place when no route sets one.

**Check yourself**

<details>
<summary>Why add a site name in a <code>TitleStrategy</code> instead of in each route's resolver?</summary>

A resolver only runs for its own route, so each one would repeat the name and any route that forgot
it would show a different title. The strategy is the one place every navigation passes through.

</details>

<details>
<summary>Where does a <code>ResolveFn</code> title still belong?</summary>

On a route whose title depends on its data or parameters, such as an order's id. The strategy
receives the result and adds the shared part.

</details>

### The wildcard route also matches the empty path

A route with `path: '**'` matches every URL that no earlier route matched, including `/`. An app
with only a wildcard route therefore shows its "not found" page on the home page. Give the empty
path its own route, ahead of the wildcard.

```ts
export const routes: Routes = [
  { path: '', pathMatch: 'full', component: Home },
  { path: '**', component: NotFound }
];
```

**Check yourself**

<details>
<summary>Why does the empty-path route need <code>pathMatch: 'full'</code>?</summary>

The default is prefix matching, and the empty path is a prefix of every URL.

</details>

<details>
<summary>Where does the wildcard route go in the list, and why?</summary>

Last. The router takes the first route that matches.

</details>

### Tailwind CSS v4 in an Angular app

Tailwind v4 is configured in CSS, not in a JavaScript config file. Angular's build runs it as a
PostCSS plugin, so an app needs three pieces:

- the packages `tailwindcss`, `@tailwindcss/postcss` and `postcss`, as dev dependencies;
- a `.postcssrc.json` in the app's root that registers the plugin;
- a global stylesheet that imports Tailwind.

```json
{ "plugins": { "@tailwindcss/postcss": {} } }
```

```css
@import 'tailwindcss';
```

- **Sass:** Angular's own guide puts `@use 'tailwindcss';` in a `.scss` entry. The `ng add tailwindcss`
  schematic instead adds a separate plain `.css` file that imports Tailwind, and lists it in the
  build's `styles` before the Sass file. The first is from the docs and the second is what the schematic produces; only the second was tried here.
  (Not checked: how each one behaves with Sass features inside the same file.)
- **The base reset:** the import includes a reset ("preflight") that removes the browser's default
  margins and heading sizes. Bare elements can look different afterwards, so check existing pages.
- **Package versions:** keep `@tailwindcss/postcss` on the same version as `tailwindcss`. A newer one
  installs its own copy of `tailwindcss` next to the first.
- **Custom utilities and layers:** define your own classes with `@utility`, and put base styles in
  `@layer base`. The `@base` directive is not a v4 feature: the build passes the block through and
  the browser ignores it.
- **Layers and priority:** a style outside any layer beats a layered one, however specific the layered
  selector is. Tailwind's utilities are in a layer, so an unlayered element rule such as
  `h1 { font-size: 2rem }` wins over a utility class on that heading. Putting element rules in
  `@layer base` lets utilities override them. It also means a component library's unlayered styles
  beat them.
- **Component styles:** each component's styles are compiled on their own, so `@apply` there cannot
  see a custom utility from the global stylesheet. Tailwind's docs give `@reference` for this (not
  tried here). Putting the class on the element or the host avoids the problem.
- **What gets scanned:** by default Tailwind looks for class names from the directory the build runs
  in, not from the stylesheet's folder. In a monorepo built from its root, every app therefore picks up
  every project's classes and ships CSS it never uses. `@import 'tailwindcss' source('./');` limits the
  automatic scan to a folder, given relative to the stylesheet. Folders outside it, such as a library's,
  then need their own `@source` line, and a missing one gives no build error, only unstyled elements.

**Check yourself**

<details>
<summary>Why does Tailwind v4 need no <code>tailwind.config.js</code>?</summary>

Its settings live in CSS: the import, theme variables and `@source` lines are in the stylesheet.

</details>

<details>
<summary>What does <code>ng add tailwindcss</code> do for an app that has only a <code>.scss</code> entry?</summary>

It creates a separate plain `.css` file that imports Tailwind, and adds it to the build's `styles` ahead of
the Sass file.

</details>

<details>
<summary>A monorepo app's CSS holds classes that only another app uses. Why?</summary>

Tailwind scans from the directory the build runs in, here the root. Limit it with `source(…)` on the
import and list the library folders with `@source`.

</details>

<details>
<summary>An existing page looks different after adding Tailwind. What is the likely cause?</summary>

The base reset removed default browser styles, such as heading sizes and list bullets.

</details>

<details>
<summary>A build fails with "Cannot apply unknown utility class" for a class the templates can use. Why?</summary>

The `@apply` is in a component's styles, which do not see the global stylesheet's definitions.

</details>

### Linting inline templates

A component can keep its template in a `.html` file or inline, in the `template` string of its `.ts`
file. Angular's ESLint tooling lints both with the template rules. For inline templates it uses a
processor that hands each template to ESLint as a virtual `.html` file named after the `.ts` file.

```js
export default [
  {
    files: ['**/*.html'], // also matches inline templates
    ignores: ['**/legacy.component.ts/**'], // skip one component's inline template
    rules: { /* template rules */ }
  }
];
```

- **Why it matters:** a config block meant for template files also applies to every inline
  template. A rule that checks class names or text then reports on those too.
- **Skipping one component:** ignore the `.ts` path followed by `/**`, because the virtual file's path
  sits under the `.ts` file's name.

**Check yourself**

<details>
<summary>Why did a rule meant for <code>.html</code> files report on a <code>.ts</code> component?</summary>

The component had an inline template, which the processor lints as a virtual `.html` file, so the
`**/*.html` block matched it.

</details>

<details>
<summary>How do you exclude one component's inline template from a block?</summary>

Add the component's `.ts` path followed by `/**` to the block's `ignores`.

</details>

### Classes in `host` are not template attributes

A component or directive can put classes on its own element with the `host` object. Those classes
are a string value in TypeScript, not a `class` attribute in a template, so a linter that checks
class names in templates does not see them.

```ts
@Component({
  selector: 'app-order-card',
  host: { class: 'order-card highlighted' },
  template: '<p>Order</p>'
})
export class OrderCard {}
```

- **Check both places:** the class checker also needs to run on `.ts` files, with a selector that
  finds the `class` value of `host` in the decorator. How to configure that depends on the linter
  plugin.
- **Bindings are separate:** `[class]` and `[class.active]` in `host` are other keys, so a selector
  for `class` does not cover them.

**Check yourself**

<details>
<summary>A misspelled class is reported in a template but not in <code>host</code>. Why?</summary>

The rule runs only on template files. The `host` class list is a TypeScript object value, which needs
its own selector on the decorator.

</details>

### Default-option tokens can replace a library's defaults

Many libraries let you set defaults by providing an injection token. Do not assume your object is
merged with the library's own defaults. Some code uses yours instead:

```ts
// inside the library
const config = { ...(this.defaults ?? new PanelConfig()), ...callerConfig };
```

Provide `{ width: '100%' }` and every other default is gone. Angular Material's dialog behaves this
way: a partial default object leaves a dialog without `role="dialog"` and without returning focus.
Provide a complete object instead:

```ts
{ provide: MAT_DIALOG_DEFAULT_OPTIONS, useValue: { ...new MatDialogConfig(), width: '100%' } }
```

Other components may merge, so read the library's source or test the result.

**Check yourself**

<details>
<summary>Why can a partial default object break behavior you never configured?</summary>

The library may use your object in place of its defaults, so every property you left out is
`undefined`.

</details>

### App initializers and environment initializers

Both run code during dependency injection setup, at different times.

- `provideAppInitializer` (Angular 19) runs once, when the application starts. Startup waits for a
  returned promise or observable.
- `provideEnvironmentInitializer` (Angular 19) runs when an environment injector is created. That
  includes the injector of a lazy route that lists it in `providers`. Nothing waits for it.

```ts
export const provideOrderSetup = () =>
  provideEnvironmentInitializer(() => inject(OrderRegistry).register('standard'));
```

A provider function that might be used in a route's `providers` needs the environment kind. An app
initializer listed there does not run (not tried here).

**Check yourself**

<details>
<summary>Which one fits registering something that a lazy route adds?</summary>

The environment initializer, because it runs when the route's injector is created.

</details>

### Font icons and SVG icons in `mat-icon`

`mat-icon` draws an icon in one of two ways.

- **Font:** a ligature name as content, `<mat-icon>home</mat-icon>`, needs an icon font. The whole
  font is downloaded however few icons are used.
- **SVG:** a registered name, `<mat-icon svgIcon="home" />`. Register each icon with
  `MatIconRegistry`:

```ts
registry.addSvgIconLiteral('home', sanitizer.bypassSecurityTrustHtml(homeSvg));
```

Only trust markup you control, never markup from a user or an API. With Angular's application
builder, `import homeSvg from './home.svg' with { loader: 'text' }` gives the file's text, so only the
imported icons are shipped. That attribute belongs to the builder: a different tool, such as a test
runner, may ignore it.

The development server also pre-bundles packages from `node_modules`, and in Angular 22 that step
ignored the attribute: a package's SVG arrived as a data URL, not as markup, while the production
build was fine. Listing the package under the serve target's `prebundle.exclude` option fixed it.

The `fontIcon` input is for fonts, not SVG. With a class-based icon font its value is a CSS class.

**Check yourself**

<details>
<summary>An app registers SVG icons and loads no icon font. What does
<code>&lt;mat-icon&gt;home&lt;/mat-icon&gt;</code> show?</summary>

The word "home".

</details>

### `assertInInjectionContext` only checks

`inject()` works only in an injection context, such as a constructor, a field initializer or a
provider factory. `assertInInjectionContext(fn)` (`@angular/core`) throws when there is none. The
function you pass is used only to name it in the error message. It is never called.

```ts
export function injectCurrency(): string {
  assertInInjectionContext(injectCurrency);
  return inject(ShopConfig).currency;
}
```

**Check yourself**

<details>
<summary>What happens if you wrap a function's whole body in
<code>assertInInjectionContext(() =&gt; { ... })</code>?</summary>

The body never runs. The arrow function is only an argument used for the error message.

</details>

<details>
<summary><code>inject()</code> already throws outside a context. Why assert as well?</summary>

The error names your function instead of the injected class, and the code states the requirement.

</details>

### `model()` and `linkedSignal` for an editable value

A `model()` is a two-way binding. Its change event fires when the component sets the value, not when
the parent writes it. A `linkedSignal` derives a writable value from a source and can look at its own
previous value, so it can keep what the user typed when the new source value is only a cleaned-up
form of it.

```ts
readonly name = model('');
protected readonly text = linkedSignal<string, string>({
  source: this.name,
  computation: (name, previous) => (previous?.value.trim() === name ? previous.value : name)
});
```

A parent writing the value the model already holds is no change, so `text` is not reset.

**Check yourself**

<details>
<summary>The user types <code>"tea "</code> and the component sets the model to <code>"tea"</code>. What
does the box show?</summary>

`"tea "`. The previous text trims to the new value, so it is kept.

</details>

<details>
<summary>A component streams its own edits with <code>distinctUntilChanged</code>. Why can a retyped
value be lost?</summary>

The stream does not see the parent's writes. After the parent empties the value, the retyped one
still equals the last one the stream saw, so it is dropped.

</details>

### `debounced` delays a signal

`debounced(source, wait)` (`@angular/core`, experimental in Angular 22) returns a read-only resource
holding a delayed copy of a signal. `wait` is a number of milliseconds, or a function that returns a
promise. In Angular 22's source, a function that returns nothing updates the value without waiting.

```ts
readonly query = signal('');
readonly settled = debounced(this.query, 300); // read settled.value()
```

It suits a delayed read, such as the request of an `httpResource`. Writing the value somewhere else
takes an effect, where an RxJS pipeline would do it in its subscription.

**Check yourself**

<details>
<summary>Why can you not call <code>set</code> on the result?</summary>

It is a read-only resource. Only the source changes it.

</details>

### `tsc` does not check templates

`tsc` checks TypeScript. To it, an inline template is a string and a template file does not exist.
Templates are checked by the Angular compiler, during a build or with `ngc --noEmit`, and how strictly
depends on `strictTemplates`. An application build checks the components it compiles, so a library
component that no app imports can hold a type error that nothing reports.

```ts
// bindable() returns string | undefined, and <app-badge> requires a string
template: '<app-badge [label]="bindable()" />' // tsc passes, ngc fails
```

**Check yourself**

<details>
<summary>A library passes <code>tsc</code> and its tests, then breaks the first app that imports it.
Why?</summary>

Nothing had compiled its templates with type checking until the app's build did.

</details>
