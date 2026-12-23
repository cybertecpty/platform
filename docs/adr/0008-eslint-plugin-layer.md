# 8. ESLint plugin layer — NgRx, Jest, deprecation, and directive-comment rules

- Status: proposed
- Date: 2026-09-02
- Deciders: djmcgrath
- Implemented by: the NgRx, Jest, `no-deprecated`, and `eslint-comments` blocks in
  `eslint.config.mjs`; the `@ngrx/eslint-plugin`, `eslint-plugin-jest`, and
  `@eslint-community/eslint-plugin-eslint-comments` devDependencies; this ADR +
  `docs/agents/conventions.md` §8 / §9 notes

## Context and problem statement

After ADRs 0003, 0004, and 0006 the workspace `eslint.config.mjs` is: `@nx/eslint`'s
`recommended` set, the `lodash` / `zod` bundle-hygiene import bans (0003), the
`@nx/enforce-module-boundaries` platform/type/domain matrix (0004), and
`typescript-eslint`'s `recommendedTypeChecked` type-aware rules (0006). That base is
deliberately **framework- and tooling-agnostic** — it knows TypeScript and the Nx
project graph, nothing else.

Four gaps sit outside what a generic ruleset can see:

1. **NgRx SignalStore footguns.** `signalStore` / `signalState` have failure modes a
   generic linter cannot recognize — unprotected mutable state, a store feature written
   without its generic type parameter, `type()` calls that should be `type<T>()`. NgRx
   ships `@ngrx/eslint-plugin` for exactly this. ADR 0005 locks Angular as the frontend
   stack and SignalStore is its state library, so the rules will have targets.

2. **Jest test smells.** A `fit` / `fdescribe` / `.only` left in a file silently runs a
   _partial_ suite green in CI. An `expect(x)` with no matcher asserts nothing. Two
   `it()` blocks with identical titles hide one result. `nx lint` on `recommended` sees
   none of this. `eslint-plugin-jest`'s `flat/recommended` does, and ADR 0007 makes Jest
   the runner for every project.

3. **Deprecated-API use.** `@typescript-eslint/no-deprecated` flags any symbol annotated
   `@deprecated`. It lives in `strict-type-checked`, which ADR 0006 deliberately did
   _not_ adopt (its `no-unsafe-*` family is too noisy) — but 0006 explicitly left the
   door open to promoting individual strict rules. Angular 22 and NestJS 11 (ADR 0005)
   deprecate across minor versions; catching a deprecated call at lint time beats
   discovering it during an `nx migrate`.

4. **Lint-suppression hygiene.** A deliberately strict ruleset (bundle bans, boundary
   matrix, ~40 type-aware rules) generates friction, and friction gets resolved with
   `// eslint-disable-next-line`. Without a rule forcing it, those comments are
   unnamed (`eslint-disable` with no rule id turns off _everything_ on that line),
   unexplained, and never cleaned up when the underlying code changes.

## Decision drivers

- The base ruleset is framework-agnostic by design; framework- and tool-aware checks
  are a separate, additive layer — not edits to the base.
- One central config, applied across the whole workspace — the same principle as ADR
  0004's boundary matrix and ADR 0006's typed linting.
- A lint suppression should be auditable: which rule, and why.
- Don't take on a plugin whose value is speculative at zero projects — but a plugin
  whose rules are **inert until matching code exists** (NgRx, Jest) costs nothing to
  wire early, and `no-deprecated` / `eslint-comments` pay off from the first file.
- Framework plugin rules should not leak onto code they don't apply to (NgRx rules on
  a NestJS service, Jest globals in production code).

## Considered options

Per gap, the choice was _add now_ / _defer to first relevant project_ / _don't add_,
plus a preset choice for each plugin and a scoping choice for NgRx.

- **NgRx** — `configs.signals` vs `configs.all` vs `configs.signalsTypeChecked`; and
  scope by `**/*.ts` / `{apps,libs}/**/*.ts` / a per-project spread / a `**/*.store.ts`
  filename glob.
- **Jest** — `flat/recommended` vs `flat/all`; scoped to spec + mock files.
- **`no-deprecated`** — promote the single rule vs adopt `strictTypeChecked` wholesale
  (rejected by 0006) vs leave it off.
- **`eslint-comments`** — `recommended` alone vs `recommended` + `require-description`
  vs also `no-use` / `no-restricted-disable`; plus ESLint's built-in
  `reportUnusedDisableDirectives`.

## Decision outcome

**Add all four**, as four additive blocks after the base rules and before
`eslint-config-prettier`.

### NgRx — `configs.signals`, scoped `{apps,libs}/**/*.ts`

- **`configs.signals`, not `configs.all`.** `signals` is the SignalStore-only subset —
  `enforce-type-call`, `prefer-protected-state`,
  `signal-store-feature-should-use-generic-type`. `all` additionally bundles the classic
  Store / Effects / component-store rules for APIs this workspace may never use. If
  classic NgRx appears, add `configs.store` / `configs.effects` then.
- **Not `configs.signalsTypeChecked`.** Its extra rules
  (`signal-state-no-arrays-at-root-level`, `with-state-no-arrays-at-root-level`) are
  opinions about state shape, and adopting it would make NgRx the first _type-checked_
  plugin config in the workspace. Revisit once there is real SignalStore code to judge
  the rules against.
- **Scoped `{apps,libs}/**/*.ts`.** ESLint flat-config `files` matches paths only, and
  ADR 0003 deliberately makes browser-reachability a `platform:frontend` **tag** with no
  parallel path convention — so the config cannot say "frontend" directly. The options:
  - `**/*.ts` — simplest; the rules are inert on non-NgRx files anyway, but a future
    rule that matched a backend construct would fire spuriously.
  - a per-project spread into each Angular project's generated `eslint.config.mjs` —
    tag-aligned and enforced, but that is per-project boilerplate (or a custom
    generator) for every Angular project.
  - `**/*.store.ts` — tight, but depends on file-naming discipline.
  - `{apps,libs}/**/*.ts` — coarse (it still covers NestJS apps and libs), needs no
    per-project wiring, and keeps the rules off `tools/**` and root scripts.

  Chose `{apps,libs}/**/*.ts` as the cheapest defensible option while there are no
  projects. The eventual Angular ADR takes the final scoping call — tighten to a
  per-project spread, or accept the glob.

### Jest — `flat/recommended`, on spec and mock files

- **`flat/recommended`, not `flat/all`.** `flat/all` turns on style opinions
  (`prefer-lowercase-title`, `max-expects`, `prefer-strict-equal`) that are a separate
  debate. `flat/recommended` is the bug-catching core: `no-focused-tests`,
  `no-disabled-tests`, `no-identical-title`, `valid-expect`, `expect-expect`,
  `no-conditional-expect`.
- **Files: `**/*.{spec,test}.ts` and `**/*.{mock,mocks}.ts`.** Spreading
  `flat/recommended` also installs the Jest globals (`describe`, `it`, `expect`) for
  those files.
- **The block also relaxes four base rules that fight test code:**
  - `@nx/enforce-module-boundaries: 'off'` — spec and mock files legitimately pull in
    test-helper libs and fixtures across platform/type boundaries, and `type:testing` libs
    are already `type:*`-broad under ADR 0004.
  - `@typescript-eslint/no-empty-function`, `no-explicit-any`, `no-non-null-assertion`
    off — mock stubs, `any`-typed fixture access, and `!` on known-present test data.

  This layers on ADR 0006's spec-file relaxation (the `no-unsafe-*` family +
  `unbound-method`) — same file-glob family, complementary rule sets.

### `@typescript-eslint/no-deprecated` — the one promoted strict rule

- `'error'`, its own block, `**/*.{ts,tsx,cts,mts}` — the same TS-only glob as ADR
  0006's typed linting. It reuses 0006's parser wiring (`projectService` +
  `tsconfigRootDir`) and is turned back off for JS/CJS/MJS by 0006's existing
  `disableTypeChecked` block.
- This is the individual strict-rule promotion 0006 anticipated ("individual strict
  rules can be promoted later"), not a move to `strictTypeChecked`.

### `eslint-comments` — `recommended` + `require-description` + built-in unused-check

- **`eslintComments.recommended`** — `disable-enable-pair` (a block `/* eslint-disable
*/` needs a matching `eslint-enable`), `no-unlimited-disable` (a disable must name
  rules), `no-duplicate-disable`, `no-unused-enable`, `no-aggregating-enable`. All code
  extensions.
- **plus `require-description: 'error'`** — not in `recommended`; forces every directive
  comment to carry a reason.
- **plus `linterOptions.reportUnusedDisableDirectives: 'error'`** — a global config
  entry (no `files`). This is the ESLint built-in that superseded
  `eslint-comments/no-unused-disable`, which the plugin deprecated in 4.7.0.
- **`no-use` and `no-restricted-disable` stay off** — too blunt (they ban directive
  comments outright / by rule).

Net contract: every `eslint-disable` in the repo must name specific rules, carry a
description, pair with an `eslint-enable` when it is a block disable, and not be dead.

### Locked parameters

- **NgRx config is `configs.signals`, scoped `{apps,libs}/**/*.ts`.** Switching to
  `configs.all` or `configs.signalsTypeChecked`, or changing the scoping strategy,
  reopens this ADR — or the Angular ADR takes the scoping decision explicitly.
- **Jest config is `flat/recommended`** on `**/*.{spec,test}.ts` +
  `**/*.{mock,mocks}.ts`. The four rule relaxations in that block
  (`@nx/enforce-module-boundaries`, `no-empty-function`, `no-explicit-any`,
  `no-non-null-assertion`) are part of the contract — a change that removes them will
  drown spec files, and one that keeps `enforce-module-boundaries` on will flag
  legitimate fixture imports.
- **`@typescript-eslint/no-deprecated` is `error`, TS extensions only**, riding ADR
  0006's parser wiring and `disableTypeChecked`. It is the only `strictTypeChecked`
  rule promoted; adopting more is a normal `eslint.config.mjs` edit, adopting the whole
  set reopens ADR 0006.
- **`eslint-comments` is `recommended` + `require-description: error` +
  `reportUnusedDisableDirectives: error`.** `no-use` and `no-restricted-disable` stay
  off.
- **Curating an individual rule** within an adopted preset (promote, demote, add an
  option) is a normal `eslint.config.mjs` edit. **Adding or removing a whole plugin, or
  swapping its preset**, reopens this ADR.

## Consequences

### Positive

- NgRx SignalStore mistakes, left-in focused tests, missing assertions, deprecated-API
  use, and unaudited lint suppressions all fail `nx lint`, from one central config.
- Composes cleanly with ADRs 0003 / 0004 / 0006: the NgRx and Jest blocks ride
  `plugins` + `rules`, `no-deprecated` rides 0006's `parserOptions`, `eslint-comments`
  is rule-only. None touch `@nx/enforce-module-boundaries` `depConstraints`, so the
  policies do not interact.
- Every `eslint-disable` written from here carries a rule id and a reason — greppable
  and reviewable, and dead ones are flagged.
- The framework plugins are wired before the first Angular project exists, so that
  project's first SignalStore is linted on day one with no per-project setup.

### Negative / risks

- **`require-description` is real friction** — no more quick bare
  `// eslint-disable-next-line`. Deliberate; called out in conventions §8 so it is not a
  surprise.
- **The NgRx `{apps,libs}` glob is the path convention ADR 0003 avoided.** A NestJS file
  that somehow tripped an `@ngrx/*` rule would get a spurious error. Unlikely — the
  rules match SignalStore call shapes — but the escape hatch is per-project scoping,
  deferred to the Angular ADR.
- **The Jest block turns `@nx/enforce-module-boundaries` off for specs**, which diverges
  from Nx's generated per-project configs (they keep it on). A frontend spec importing a
  backend lib will not be flagged at lint time. Accepted: `type:testing` libs are
  already `type:*`-broad, specs legitimately wire fixtures across boundaries, and a spec
  reaching into production code it should not is a code-review catch (review-priorities
  §10), not a lint one.
- **`no-deprecated` depends on upstream `@deprecated` JSDoc accuracy** — false negatives
  where a dependency under-annotates. It also adds a type-aware rule, but 0006 already
  pays the type-checker cost.
- **Four more version pins** across ESLint 9 / `typescript-eslint` 8 major bumps.
  `@ngrx/eslint-plugin` tracks the NgRx major line (22.x alongside Angular / NgRx 22) —
  an `nx migrate` of Angular must bump it in lockstep or the plugin's peer range breaks.
- **No projects yet** — the NgRx and Jest rules are unexercised against real
  application code (the same caveat as ADRs 0003 / 0004 / 0006 / 0007). Verified only
  against probe files: `jest/no-focused-tests` on a `.test.ts`,
  `@typescript-eslint/no-deprecated` on a locally-annotated symbol, and
  `eslint-comments/require-description` on a bare directive.

## More information

- `eslint.config.mjs` — the NgRx block, the Jest block, the `no-deprecated` block, and
  the `linterOptions` + `eslint-comments` blocks, all between the bundle-hygiene block
  and `eslint-config-prettier`.
- `package.json` — the three devDependencies: `@ngrx/eslint-plugin` (tracks the NgRx
  major), `eslint-plugin-jest`, `@eslint-community/eslint-plugin-eslint-comments`.
- ADR 0003 (`frontend-bundle-hygiene`) and ADR 0004 (`nx-module-boundaries`) — the
  import-ban and boundary-matrix lint policies this layers on; also the source of the
  "no frontend path convention" constraint behind the NgRx scoping decision.
- ADR 0006 (`typed-linting`) — the `recommendedTypeChecked` base, the parser wiring and
  `disableTypeChecked` block `no-deprecated` reuses, and the spec-file relaxation the
  Jest block extends.
- ADR 0005 (`application-frameworks`) — Angular + NestJS, the stacks the NgRx and Jest
  plugins target.
- ADR 0007 (`jest-test-runner`) — Jest as the runner `eslint-plugin-jest` lints for.
- `docs/agents/conventions.md` §8 "Coding standards" (the plugin layer + the
  `eslint-disable` contract) and §9 "Testing & verification" (the Jest lint rules).
- Plugin docs: `@ngrx/eslint-plugin` rule reference; `eslint-plugin-jest`
  `flat/recommended`; `@typescript-eslint/no-deprecated`;
  `@eslint-community/eslint-plugin-eslint-comments` `require-description` +
  `disable-enable-pair`; ESLint `linterOptions.reportUnusedDisableDirectives`.

## Amendment (2026-10-16): `eslint-plugin-unicorn`, a curated rule list

- Status: proposed
- Deciders: djmcgrath
- Implemented by: the `unicorn` block in `eslint.config.mjs`; the `eslint-plugin-unicorn`
  devDependency (#128)

The workspace imports Node built-ins with the `node:` prefix (`node:path`,
`node:child_process`), but nothing enforced it: four bare imports passed lint, typecheck and
the pre-commit hooks on the #123 branch and were only caught in review. `eslint-plugin-unicorn`
enforces the prefix (`prefer-node-protocol`, with an automatic fix) and carries a number of
rules that catch real bugs rather than style.

### Decision

- **Add `eslint-plugin-unicorn` to the plugin layer**, in its own block on
  `**/*.{ts,tsx,cts,mts,js,jsx,cjs,mjs}`, next to the bundle-hygiene and NgRx blocks.
- **A curated list of rules, never a preset.** `recommended` is opinionated and conflicts with
  this repo (file-name casing, `no-null`, `prevent-abbreviations`, `prefer-module`). Enabled,
  all `error`:

  | Rule                                   | Catches                                                        |
  | -------------------------------------- | -------------------------------------------------------------- |
  | `prefer-node-protocol`                 | `'path'` instead of `'node:path'` (auto-fix)                   |
  | `error-message`                        | `new Error()` with no message                                  |
  | `throw-new-error`                      | `throw Error('x')` without `new`                               |
  | `new-for-builtins`                     | `Date()` returning a string; `new String()` and other wrappers |
  | `no-instanceof-builtins`               | `x instanceof Array`, wrong across realms (Jest VM contexts)   |
  | `no-thenable`                          | objects with a `then` property                                 |
  | `no-await-in-promise-methods`          | `Promise.all([await a, await b])`, which serializes            |
  | `no-single-promise-in-promise-methods` | `Promise.all([x])`                                             |
  | `no-array-fill-with-reference-type`    | `new Array(n).fill({})` sharing one object                     |
  | `no-unused-array-method-return`        | ignored `.map()` / `.filter()` / `.find()` results             |
  | `no-negation-in-equality-check`        | `!a === b`                                                     |
  | `no-accessor-recursion`                | a getter or setter that calls itself                           |
  | `no-new-buffer`                        | deprecated, unsafe `new Buffer()`                              |
  | `no-invalid-remove-event-listener`     | `removeEventListener('x', fn.bind(this))`                      |
  | `prefer-structured-clone`              | `JSON.parse(JSON.stringify(x))` deep copies                    |

  `no-instanceof-builtins` keeps its default `loose` strategy, which doesn't cover `Error`;
  widening it to `strict` is a separate call.

- **Left off deliberately.** `prefer-module` and `prefer-top-level-await` (the `tools/`
  projects are CommonJS), `no-null` (Angular APIs use `null`), `no-process-exit` (scripts exit
  with codes). `no-abusive-eslint-disable` duplicates the `eslint-comments` contract above, and
  `no-unnecessary-await` duplicates `@typescript-eslint/await-thenable` (ADR 0006) on TS files,
  which is nearly all the code; plain JS goes without it.
  `no-array-callback-reference` and the style rules are too noisy for their value.
- **Pinned to `^65.0.1`.** Every release from 66.0.0 declares `eslint: ">=10.4"`; the
  workspace is on ESLint 9. 65.0.1 is the newest release that supports ESLint 9
  (`>=9.38.0`). Moving past 65 waits on the ESLint 10 migration.

### Considered options (for `node:` enforcement alone)

- **ESLint's `no-restricted-imports` built from `module.builtinModules`.** No new dependency,
  but no automatic fix, and it would collide with the ADR 0003 lodash ban: in flat config a
  later block's options for the same rule replace an earlier block's, so both bans would have
  to share one option set.
- **`eslint-plugin-import-x` (`enforce-node-protocol-usage`) or `eslint-plugin-n`
  (`prefer-node-protocol`).** They cover only the `node:` part, and each is as large as
  unicorn.

### Consequences

- Bare built-in imports and the bug patterns above fail `nx lint`; `eslint --fix` (and the
  pre-commit hook) rewrites bare imports automatically.
- Run at `warn` first across the workspace: zero findings for every rule (217 files), so none
  was dropped and nothing needed fixing.
- One more version pin, held back a major by the ESLint 9 peer range.
- Adding a rule from the plugin is a normal `eslint.config.mjs` edit; adopting a preset
  reopens this ADR.

## Amendment (2026-10-17): Jest block covers every test-artifact suffix

- Status: proposed
- Deciders: djmcgrath
- Implemented by: the Jest block's `files` in `eslint.config.mjs`; the naming convention in
  `.claude/rules/testing.md` (#136)

Test helpers outside spec files are named `<name>.<kind>.ts`, where the kind says what the
artifact is: a test double (`mock`, `stub`, `fake`) or test data (`fixture`), each with a plural
form for a file holding several. The Jest block only matched `*.{mock,mocks}.ts`, so a
`*.fixture.ts` (the first being `nx-executor-context.fixture.ts` in `nx-testing`) got neither the
Jest globals nor the test-code relaxations.

### Decision

- **The locked Jest glob widens** from `**/*.{mock,mocks}.ts` to
  `**/*.{mock,mocks,stub,stubs,fake,fakes,fixture,fixtures}.ts`, next to
  `**/*.{spec,test}.ts`. `flat/recommended` and the four relaxations are unchanged.
- **No `spy` or `dummy` suffix.** Spies are created inline (`jest.spyOn`) and dummies are
  literals; neither warrants its own file.
- **No `builder` suffix.** A test-data builder (a function returning valid data with per-test
  overrides) is a `.fixture`. `*.builder.ts` would collide with production builders (query or URL
  builders) and with Angular CLI builders, the Architect counterpart of Nx executors, and the
  glob would then wrongly lint them as test code. `.factory` was rejected for the same reason
  (Angular injection factories).

### Consequences

- These suffixes are reserved for test artifacts. A production file using one of them would get
  Jest globals and relaxed rules. `mock`, `stub`, `fake` and `fixture` have no common production
  meaning, which is why they were chosen.
- Coverage is unaffected: the preset still counts these files, so fixtures and fakes in a
  `type:testing` lib need their own specs.

## Amendment (2026-10-20): `eslint-plugin-perfectionist`, `sort-modules` only

- Status: proposed
- Deciders: djmcgrath
- Implemented by: the `perfectionist` block in `eslint.config.mjs`; the
  `eslint-plugin-perfectionist` devDependency (#169)

Conventions §8 says new or substantially reorganized TypeScript files put type declarations
before runtime implementation and alphabetize within groups. Nothing enforced it, so it
depended on reviewers remembering. In #166 a file grew across several review rounds, ended up
with runtime state above its types and unsorted constants and exports, and nobody noticed until
the maintainer asked.

### Decision

- **Add `eslint-plugin-perfectionist` and enable only `perfectionist/sort-modules`**, `error`,
  on `**/*.{ts,tsx,cts,mts}`. It orders top-level declarations and has an autofix.
- **Groups, in order:** `interface` / `type` / `enum` (one group), `class`, exported
  `function`s, private `function`s. Alphabetical within a group (the plugin's default
  `alphabetical`, case-insensitive). The exported-before-private split follows the order applied
  by hand in #166; types are not split by export status.
- **Never a preset.** The plugin's `recommended-*` configs also sort object keys, union members,
  JSX props, classes and more, which goes well beyond §8 and would churn the whole repo.
- **Imports and exports stay with the formatter.** `prettier-plugin-organize-imports` owns import
  order (conventions §8, "don't hand-sort imports"). Perfectionist's `sort-imports`,
  `sort-named-imports`, `sort-exports` and `sort-named-exports` stay off, as they would fight
  it. `sort-modules` itself skips `import` and `export * from` and leaves `export { a }`
  re-exports alone.

### What the rule can and cannot reorder (v5.12.1, read from the source)

- **`const` / `let` are never moved.** A variable declaration (including `export const`), an
  expression statement or a control-flow statement ends the current sorting run. Only the
  consecutive function, class, enum, interface and type declarations between two such statements
  are sorted, and nothing moves across one. This is what keeps runtime-order-sensitive code
  (`const` initializers, module state, `jest.mock` calls, side-effecting statements) out of
  reach. The cost is that the rule sees a type declared _after_ a `const` and a function declared
  _before_ it as unrelated, so "types first" holds within each run, not across the whole file.
- **Class and enum dependencies are tracked.** With the default
  `useExperimentalDependencyDetection: true`, a class (`extends`, static initializers,
  decorators) or an enum (initializers) is never moved above a declaration it depends on in
  the same run. Function declarations are hoisted, so moving them is safe.
- The plugin's source marks the legacy dependency detection for removal once
  `useExperimentalDependencyDetection` is the only mode, so the config leaves that option at its
  default (`true`) rather than setting it.
- The `class` group is an addition to §8's two-part rule (types, then runtime): classes are
  runtime declarations with tracked dependencies, so they sit between the types and the
  functions.

### Rollout

Run over the TypeScript sources in `apps/`, `libs/` and `tools/` before choosing, the rule found
**44 errors in 28 files**, all fixable (46 in 29 files if exported and private functions share a
group). The cleanup is a mechanical, comment-preserving move of whole declarations, so the rule
is `error` from the start and the same PR autofixes the existing code, rather than starting at
`warn` or scoping by path with a follow-up. Conventions §8 says "new/substantially-reorganized
files", but a lint rule cannot tell old from new, and a 28-file cleanup is cheaper than a
permanent exception list.

### Considered options

- **`@typescript-eslint/member-ordering`.** Orders class and interface members only, not
  top-level declarations.
- **A custom rule.** More code to own for a rule the plugin already has.
- **`sort-modules` with `type: 'usage'`.** Sorts by use rather than alphabetically, which is not
  what §8 says.

### Consequences

- Misordered declarations fail `nx lint`, and `eslint --fix` (and the pre-commit hook) repairs
  them. Imports stay with the formatter, so `nx format:check` and `nx lint` do not disagree.
- Not every §8 violation is caught: a type declared below a `const` is not hoisted above the
  functions that precede it. Reviewers still own the cross-barrier case.
- One more version pin (`eslint-plugin-perfectionist` 5.12.1, peer `eslint ^8.45 || ^9 || ^10`,
  so it is not held back by the ESLint 9 workspace). It is pinned exactly rather than with a
  caret because the dependency and barrier behavior above was verified against this release and
  a sort rule's output changes with its version. 5.13.0 was published the day this was added, so
  the earlier release was taken.
- Adding another perfectionist rule is a normal `eslint.config.mjs` edit only if it does not
  touch imports or exports; adopting a preset reopens this ADR.

## Amendment (2026-10-27): pre-commit autofixes mechanical rules only

### Context

The pre-commit hook ran `eslint --fix` on every staged file, so every enabled fixer applied
after the author had stopped looking at the code. Some fixers change behaviour:
`unicorn/new-for-builtins` turns `Date()` into `new Date()`, `no-unnecessary-type-assertion`
trusts types that may be wrong, and `no-var` changes hoisting. Nobody had chosen that for this
ruleset (#210).

### Decision

Pre-commit applies autofixes for an allowlist of **mechanical** rules only. Every other finding
is reported and fails the commit, so the author decides. A rule is mechanical only if its fix
cannot change what the code does (ordering, import style, redundant syntax). The allowlist is
`MECHANICAL_RULES` in `scripts/mechanical-rules.cjs`; `lint-staged` runs
`scripts/eslint-fix-mechanical.cjs` instead of `eslint --fix`. A new autofixable rule is
classified when it is added: allowlisted if mechanical, left off if not. `reportUnusedDisableDirectives`
fixes carry no rule id, so they are never applied. On-save fixing in the editor stays off;
`eslint.validate` lists the six languages so problems show in the editor.

### Considered options

- **Keep `eslint --fix` for everything.** Simplest, and leaves the silent rewrites.
- **Remove autofix from pre-commit.** Safest, but loses the ordering and import-style repairs
  this ADR's rules rely on (`sort-modules`, `prefer-node-protocol`).
- **Allowlist (chosen).** Keeps those repairs and blocks the rest.
- **A script in `scripts/`, not a tools project.** ESLint's CLI cannot fix by rule, so the
  runner uses the Node API. It is an executable script with no importable code, so it sits
  beside `.github/scripts` rather than in `tools/`. It is not in `bin/`, which `.gitignore`
  ignores for .NET output.

### Consequences

- The sentences above that say `eslint --fix` and the pre-commit hook repair bare imports and
  misordered declarations still hold: both rules are on the allowlist.
- A commit with a semantic-rule violation fails with the lint error and changes nothing.
- The allowlist is a second place to touch when adding an autofixable rule. A rule left off it
  is safe, since it only means the author fixes that finding by hand.

## Amendment (2026-11-10): Vitest replaces Jest in the test-code block (#208)

- Status: accepted
- Deciders: djmcg
- Implemented by: issue #208; ADR 0018

ADR 0018 made Vitest the only TypeScript test runner, so the plugin layer drops
`eslint-plugin-jest`. Everything above that names the Jest block, its `flat/recommended` preset,
the Jest globals or `jest.spyOn` now reads as the Vitest block, `@vitest/eslint-plugin`'s
`recommended` preset and `vi.spyOn`.

### Decision

- **One test-code block.** `@vitest/eslint-plugin`'s `recommended` config applies to
  `**/*.{spec,test}.ts` and every test-artifact suffix from the 2026-10-17 amendment. It brings
  the same smell rules (focused and disabled tests, `valid-expect`, duplicate titles) and keeps
  the same relaxations: `@nx/enforce-module-boundaries` and the three TS rules stay off for test
  code.
- **The path-glob list is gone.** While both runners were in the tree, `vitestSpecFiles` listed the
  migrated projects by path, because flat config cannot read project tags. With no second runner
  there is nothing to scope.
- **Only e2e is carved out.** `apps/*/e2e` specs keep the Playwright block, and the Vitest block
  ignores them.
- **`eslint-plugin-jest` is removed** from the devDependencies, not scoped.

### Consequences

- The Jest rules and globals are no longer installed, so a left-in `jest.*` call in a spec is an
  undefined global and fails `typecheck` and `nx lint`.
- The ADR 0007 pairing named under More information above no longer holds: the plugin lints for
  Vitest.

## Amendment (2026-11-25): test artifacts are found by folder, not by suffix (#390)

- Status: accepted
- Deciders: djmcgrath
- Implemented by: `testArtifactFiles` and `vitestTestCode` in `eslint.config.mjs`; ADR 0022

ADR 0022 retires the `.mock`, `.stub`, `.fake` and `.fixture` suffixes. The 2026-10-17 amendment
(the suffix glob) and the 2026-11-10 amendment's "every test-artifact suffix" no longer apply.

### Decision

- **The Vitest block has two entries.** `**/*.{spec,test}.ts` (minus `apps/*/e2e`) and every file
  under a `testing` lib's `src`, `{libs,tools}/**/testing/src/**/*.ts`. Both use the same rules and
  the same relaxations.
- **The shared Playwright lib is excluded from the folder entry.** Its gate code keeps the
  Playwright rules; its specs still match the first entry.
- **The `spy`, `dummy` and `builder` decisions in the 2026-10-17 amendment stand.** A test-data
  builder is a `fixture`, now a word in the file's name.

### Consequences

- A test artifact outside a `testing` lib's `src` is not linted as test code. `testing.md` requires
  artifacts to live in a `testing` lib.

## Amendment (2026-12-21): `eslint-plugin-better-tailwindcss`, per app (#498)

- Status: proposed
- Deciders: djmcgrath
- Implemented by: the `better-tailwindcss` blocks in `apps/cybertec-io/eslint.config.mjs` and
  `apps/gamers-source/core/eslint.config.mjs`; the `tailwindStylesheet` override in
  `.prettierrc.json`; the `eslint-plugin-better-tailwindcss` devDependency

Two apps use Tailwind v4 (ADR 0012): the Astro site, and `gamers-source-core`. A misspelled or
conflicting Tailwind class produces no styling and no build error, so nothing reported it. Prettier's
Tailwind plugin sorts class order but cannot sort `.astro` files: `prettier-plugin-astro` 1.x emits
a JSX-style syntax tree, and `prettier-plugin-tailwindcss` 0.8.1 walks the older `children` shape,
so class lists in `.astro` files were never reordered.

### Decision

- **Add `eslint-plugin-better-tailwindcss`, pinned exactly (4.12.0),** in each app's own
  `eslint.config.mjs`, not the root. Each block points `entryPoint` at that app's Tailwind
  stylesheet, so custom theme classes (`text-copper`, `px-pad-x`) count as known. The path is
  absolute, built from `import.meta.dirname`: `nx lint` runs from each project's folder, and a
  workspace-relative path is not found.
- **Rules, `error`:** `no-unknown-classes`, `no-conflicting-classes`, `no-duplicate-classes`, on
  the app's templates (`.html` in the Angular app, `.astro` in the Astro site). No preset.
- **Class order:** the Astro site turns on `enforce-consistent-class-order` (autofixable), because
  Prettier cannot sort `.astro` files. The Angular app leaves it off: Prettier sorts its templates,
  with `tailwindStylesheet` set for them in `.prettierrc.json`, and two sorters would fight.
- **The `nx-welcome` placeholder is excluded** from the Angular block. It styles its inline
  template with its own component CSS classes, which the unknown-class rule cannot tell from typos.

### Consequences

- A component CSS class defined in an Angular component's own `styles` is reported as unknown.
  Prefer Tailwind utilities there, or add that rule's `ignore` option for the class.
- If `prettier-plugin-tailwindcss` starts sorting `.astro` files, drop the Astro block's
  `enforce-consistent-class-order` rule, so the two do not disagree.
- One more version pin, exact because a class-order rule's output changes with its version.
- The pre-commit hook autofixes only TypeScript and JavaScript (ADR 0008, 2026-10-27), so Astro
  class order is repaired by `eslint --fix` or caught by `nx lint`, not on commit.

## Amendment (2026-12-23): `better-tailwindcss` for libraries, in the root config (#508)

- Status: proposed
- Deciders: djmcgrath
- Implemented by: the `libraryTailwind` blocks in `eslint.config.mjs`; `styles/lint.css`; the
  `lint` inputs in `nx.json`

The 2026-12-21 blocks sit in each app's config, so a class in a library's template was not checked.

### Decision

- **Two blocks in the root config,** on `libs/**/*.html` (external and inline templates) and
  `libs/**/*.ts` (`host` classes), with `no-unknown-classes`, `no-conflicting-classes` and
  `no-duplicate-classes` at `error`. A new library under `libs/` is covered without adding anything.
- **Checked against the shared preset.** The plugin needs a stylesheet that imports Tailwind, so
  `styles/lint.css` imports `tailwindcss` and `preset.css`. No build uses it.
- **`host` classes take their own selector,** because in TS source they are not an attribute: the
  `class` value of the `host` object passed to `@Component` or `@Directive`. The TS block checks
  nothing else.
- **`styles/**` is added to the `lint` inputs in `nx.json`,** so a preset change reruns library lint.
  A project that declares its own `lint` inputs has to list it.

### Considered options

- **A block in each library's config.** Each new library would need the same edit, and a missing one
  is silent.

### Consequences

- A library is checked against the preset only, so a class that one app's stylesheet defines is
  reported as unknown.
- Host bindings (`[class]`, `[class.name]` and `@HostBinding('class')`) are not checked.
- Libraries under `apps/` are not matched by the `libs/**` globs.
- Class order in library templates is not checked.

## Amendment (2026-12-23): `host` classes in Angular apps (#522)

- Status: proposed
- Deciders: djmcgrath
- Implemented by: `tailwindClassBlocks` in `eslint.config.mjs`, spread by that file and by
  `apps/gamers-source/core/eslint.config.mjs`. It replaces the `libraryTailwind` blocks named above

The app blocks of 2026-12-21 cover templates only, and the `host` blocks above match `libs/**`, so a
misspelled class in an app component's `host` passed lint.

### Decision

- **The Angular app's config checks `host` classes,** against that app's own stylesheet, with the
  same three rules and the same selector as libraries. Both configs spread the blocks that the root
  config's `tailwindClassBlocks(entryPoint)` returns, so they cannot drift.
- **A new Angular app that uses Tailwind spreads it too,** with its own stylesheet. Host bindings are
  not checked, as for libraries.

## Amendment (2026-12-23): `better-tailwindcss` for app-owned libraries (#531)

- Status: proposed
- Deciders: djmcgrath
- Implemented by: `appOwnedLibFolders` in `tools/nx/utils`, used by `eslint.config.mjs`

The root blocks also cover the libraries an app owns (ADR 0023), against `styles/lint.css`, found by
their `tsconfig.base.json` aliases. This replaces "Libraries under `apps/` are not matched" above.
