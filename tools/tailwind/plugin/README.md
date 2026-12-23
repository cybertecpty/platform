# tailwind-plugin

The workspace's own Nx plugin for Tailwind CSS (`platform:tools`, `type:plugin`, not application
code). Its decisions are in `docs/adr/0026-tailwind-preset-and-library-class-sources.md`.

## Generators

- [`sources-sync`](src/lib/generators/sync/README.md): a sync generator that keeps the `@source`
  lines in each app's `src/tailwind.css` in step with the `core`, `feature` and `ui` libraries the app depends on.

  ```sh
  pnpm nx sync
  ```

## Building

Run `pnpm nx build tailwind-plugin` to build the library.

## Running unit tests

Run `pnpm nx test tailwind-plugin` to execute the unit tests via [Vitest](https://vitest.dev/).
