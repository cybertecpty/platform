# angular-material-ui

Shared components built on Angular Material.

A component that wraps Angular Material takes a `Mat` prefix (`MatSearchField`,
`ct-mat-search-field`), to tell it apart from components built on other UI libraries.

## MatSearchField

A field for entering a search term. It fetches nothing.

```html
<ct-mat-search-field [(term)]="term" />
```

| Input        | Default           | Purpose                                |
| ------------ | ----------------- | -------------------------------------- |
| `term`       | `''`              | The search term, bound both ways.      |
| `label`      | `'Search'`        | The field's label.                     |
| `maxLength`  | `100`             | The most characters that can be typed. |
| `appearance` | the app's default | `'fill'` or `'outline'`.               |

- The typed term is emitted after a 300 ms pause, and at once on Enter and on clearing.
- It is trimmed, and a term under two characters is emitted as `''`.
- A term the page sets is shown as given and is not emitted back. `maxLength` does not shorten it.
- Setting `''` while `term` is already `''` changes nothing, so text not yet emitted stays.

The field fills its container. It registers its own icons. It is styled with Tailwind classes, so the
app needs Tailwind set up.

## Running unit tests

Run `nx test angular-material-ui`.
