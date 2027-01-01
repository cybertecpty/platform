# `ng-comp` generator

Creates an Angular component in an existing library, wrapping the `component` generator of
`@nx/angular`.

## What it does

The generator:

1. Checks that `name` is kebab-case and starts with a letter. It becomes the component's class name
   and file names, and an identifier cannot start with a digit.
2. Checks that `--project` is a `type:core`, `type:feature` or `type:ui` library. It refuses any
   other type, including an app or a project with no `type` tag, and writes nothing.
3. Refuses to run when the component's `.ts`, `.spec.ts`, template or style file already exists in
   the folder, so a run cannot replace a component you have edited, or a stylesheet of the same
   name. Without `--path`, it also refuses when the component is in the other default folder,
   `src/lib` or `src/lib/{name}`, so the barrel never exports two classes of one name.
4. Runs the `@nx/angular` component generator, with the component's files in the library's
   `src/lib` folder. Unless `--path` says otherwise (ADR 0025), a component goes directly in
   `src/lib`, or in `{name}` when `--inlineTemplate` or `--inlineStyle` is false.
5. Adds the component to the library's `index.ts`, once, unless `--export=false` or the component
   has a default export. A component that is not standalone is exported by the `@nx/angular`
   generator instead.
6. Formats the files, unless `--skipFormat` is set.

Components are standalone and single-file by default: the template and CSS styles are inline. The change detection strategy is
the default of the `@nx/angular` component generator (see `changeDetection` below).

## Usage

```sh
nx g @cybertecpty/angular-plugin:ng-comp {name} --project={library}
```

## Options

- `name` — the first positional argument: the component's name, in kebab-case starting with a
  letter. Required, and prompted for when it is missing.
- `project` — the library to add the component to. Required, and prompted for when it is missing.
  It must be a `core`, `feature` or `ui` library.
- `path` — the folder to create the component in, relative to the library's `src/lib` folder. The
  files go directly in it. The default is `src/lib` itself, which gives `{name}.ts`, or `{name}`
  when `--inlineTemplate` or `--inlineStyle` is false, which gives `{name}/{name}.ts`. The
  component is always named by `name`. The path is always read from `src/lib`, so `..` cannot leave
  it.
- `prefix` — the prefix of the generated selector.
- `selector` — the full selector, instead of one built from the prefix and name.
- `skipSelector` — generate no selector. Defaults to `false`.
- `type` — a type to append to the file names. None is appended by default.
- `style` — the style file extension: `css`, `scss`, `sass`, `less`, or `none` for no style file.
  Defaults to `css`. It applies only with `--inlineStyle=false`: inline styles write no file,
  whatever `style` says.
- `inlineStyle` — put the styles in the component file. Inline styles are CSS unless the project's
  build and tests are configured for another language. Defaults to `true`.
- `inlineTemplate` — put the template in the component file. Defaults to `true`.
- `ngHtml` — name the template file `.ng.html`, not `.html`. Defaults to `false`.
- `displayBlock` — add `:host { display: block; }` to the styles. Defaults to `false`.
- `changeDetection` — `Default`, `Eager` or `OnPush`. Not set here: the `@nx/angular` component
  generator picks `OnPush` for Angular 22 or later and `Default` for lower versions. `Eager` needs
  Angular 22 or later.
- `viewEncapsulation` — `Emulated`, `None` or `ShadowDom`.
- `standalone` — whether the component is standalone. Defaults to `true`.
- `module` — the NgModule that declares the component. Only for a non-standalone component.
- `skipImport` — do not import the component into its NgModule. Defaults to `false`.
- `export` — export the component from the library's entry point (`index.ts`). Defaults to `true`.
  A component with a default export is not exported from it. For a component that is not
  standalone, the `@nx/angular` generator does the exporting, and also lists it in the NgModule's
  `exports`.
- `exportDefault` — use a default export, not a named one. Defaults to `false`.
- `skipTests` — do not create a `spec.ts` file. Defaults to `false`.
- `skipFormat` — skip formatting the generated files. Defaults to `false`.

Every option other than `name`, `project`, `path`, `export` and `skipFormat` is passed on to the
`@nx/angular` component generator, which describes it in full.
