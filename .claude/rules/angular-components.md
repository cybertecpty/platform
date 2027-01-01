---
paths:
  - '{apps,libs}/**/*.ts'
---

# Angular components

- A small reusable component keeps its template, styles and class in its `.ts` file (`template` and
  `styles`, not `templateUrl` or `styleUrl`).
- This is not required of every component. A larger one, such as a page component that is the parent
  of several smaller presentational components, may use separate files.
- Styles are plain CSS. Library tests and builds do not compile inline SCSS.
- Style with Tailwind classes, in the template and in `host`. Write component CSS only for what the
  classes cannot do.
- When a small reusable component's file grows too large, refactor: move parts into child
  components, directives, stores or functions.
