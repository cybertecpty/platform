---
paths:
  - '{apps,libs}/**/*.ts'
---

# Angular components

- A component's template, styles and class are all in its `.ts` file (`template` and `styles`, not
  `templateUrl` or `styleUrl`).
- Styles are plain CSS. Library tests and builds do not compile inline SCSS.
- When the file grows too large, refactor: move parts into child components, directives, stores or
  functions. Don't move the template or styles into their own files.
