# angular-core

App-level Angular pieces that more than one app reuses. As a `type:core` library, only apps and
testing libraries may import it.

## PageNotFound

The page for an app's wildcard route, for apps that don't need their own. Keep it the last route:

```ts
{ path: '**', component: PageNotFound, title: 'Page not found' }
```

It lives here, not in a UI library, because only an app's route table should use it.

The app's Tailwind stylesheet must import `styles/preset.css`, which defines `flex-center` and
`fill-space`, and list this library in an `@source` line.

## Running unit tests

Run `nx test angular-core` to execute the unit tests.
