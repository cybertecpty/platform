# angular-logging-utils

Logger helpers that feature libraries and applications share without depending on application-level
setup. The application-level logger setup lives in `angular-logging-core`.

## `injectLogger`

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

Run `nx test angular-logging-utils` to execute the unit tests via [Vitest](https://vitest.dev/).
