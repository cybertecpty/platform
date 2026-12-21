# angular-plugin

The workspace's own Nx plugin for Angular (`platform:tools`, `type:plugin`, not application code). It
wraps the `@nx/angular` generators and applies the naming, directory, tag and test conventions from
`docs/adr/0009-lib-directory-layout.md` and `docs/adr/0018-vitest-test-runner.md`.

## Generators

Each generator's folder under `src/lib/generators/` has its own `README.md` with the full list of
options.

- [`ng-comp`](src/lib/generators/component/README.md): create an Angular component in a `core`,
  `feature` or `ui` library, under its `src/lib` folder, wrapping `@nx/angular:component`.

  ```sh
  pnpm nx g @cybertecpty/angular-plugin:ng-comp {name} --project={library}
  ```

- [`ng-lib`](src/lib/generators/library/README.md): create an Angular library (`core`,
  `data-access`, `feature`, `ui`, `testing` or `utils`) under
  `libs/<domain>[/<subdomain>...]/[<group>/]<type>` (or `apps/<app>/...` with `--app`, ADR 0023),
  wrapping `@nx/angular:library`.

  ```sh
  pnpm nx g @cybertecpty/angular-plugin:ng-lib {type} --domain={domain}
  ```

- [`ng-pwa`](src/lib/generators/pwa/README.md): set up an existing Angular app as a PWA (web app
  manifest, icons and service worker), wrapping the `@angular/pwa` schematic.

  ```sh
  pnpm nx g @cybertecpty/angular-plugin:ng-pwa --project={app}
  ```

- [`ng-tailwind`](src/lib/generators/tailwind/README.md): set up an existing Angular app for
  Tailwind CSS v4, wrapping the `tailwind` schematic of `@schematics/angular`.

  ```sh
  pnpm nx g @cybertecpty/angular-plugin:ng-tailwind --project={app}
  ```

A `types` library, and any library that is not Angular-specific, comes from the `ts-lib` generator
of `js-plugin`.

## Building

Run `pnpm nx build angular-plugin` to build the library.

## Running unit tests

Run `pnpm nx test angular-plugin` to execute the unit tests via [Vitest](https://vitest.dev/).
