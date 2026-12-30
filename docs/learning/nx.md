# Nx study guide

Reading material for learning Nx. It is not a rule file and agents do not need to load it. The
examples are generic and are not tied to any particular codebase, so they stay correct as code
changes. It follows the same conventions as `dotnet.md` in this folder.

## How entries are written

- **By topic, not by date.** Add to an existing topic before starting a new one.
- **One entry per concept:** what it is in a sentence or two, why it is used, a short generic
  example, then a few "Check yourself" questions. The answers are folded away so you can cover them
  and test recall.
- **Generic examples only.** Use made-up types such as `Order` or `Product`. Do not quote or link to
  a specific project's code, files or decision records.
- **Plain language.** Say which Nx version introduced a feature when that helps you date it.
- **Mark anything unverified.** Say so, instead of stating it as fact.

## Task configuration

### The `"..."` spread token

Target configuration is layered: values that a plugin infers, then `targetDefaults`, then the
project's own settings. A later array normally **replaces** the earlier one. Putting the string
`"..."` in it inserts the earlier values at that position, so you can add to a list without copying
it.

```json
{
  "targetDefaults": {
    "test": {
      "inputs": ["...", "{workspaceRoot}/test-setup.ts"]
    }
  }
}
```

If the inferred inputs are `["default", "^default"]`, the result is
`["default", "^default", "{workspaceRoot}/test-setup.ts"]`.

- **Position matters:** entries before `"..."` come first, entries after it come last.
- **Without it:** the inferred inputs are gone. A change to a source file may then no longer
  invalidate the cache.
- **Objects too:** a `"...": true` key spreads the earlier object's keys into this one.
- **Check the result:** `nx show project {name} --json` prints the merged configuration.

**Check yourself**

<details>
<summary>A default sets <code>"inputs": ["{workspaceRoot}/theme.css"]</code> on a target with inferred inputs. What is wrong?</summary>

The array replaces the inferred inputs, so only `theme.css` affects the cache. Editing a source file
can return a stale cached result.

</details>

<details>
<summary>How do you confirm what a target's inputs ended up as?</summary>

Print the merged project configuration with `nx show project {name} --json`.

</details>

### Generated files that are not committed

Nx builds a task's cache hash from its inputs, and a file pattern does not pick up gitignored files.
When one task generates code that another compiles, declare the generated files as inputs:

```json
{ "inputs": ["default", { "dependentTasksOutputFiles": "**/*.ts", "transitive": true }] }
```

**Check yourself**

<details>
<summary>A generator upgrade changes the output, but the consumer replays a cached typecheck. What is missing?</summary>

The generated files in the consumer's inputs.

</details>

## Project graph

### Implicit dependencies

`implicitDependencies` declares a dependency that no import shows:

```json
{ "implicitDependencies": ["orders-api"] }
```

It is a real edge in the graph. Affected detection follows it, and so do module boundary rules that
look at indirect dependencies. It takes project names; an npm package name was rejected.

**Check yourself**

<details>
<summary>A lib gains an implicit dependency on an app and lint starts failing elsewhere. Why?</summary>

Projects that import the lib now reach the app through it, which a boundary rule may forbid.

</details>

## Module boundaries

### How tag rules combine

The module boundary lint rule limits imports by project tags. Each constraint names a source tag and
what a project with that tag may depend on:

```json
{
  "depConstraints": [
    { "sourceTag": "scope:orders", "onlyDependOnLibsWithTags": ["scope:orders", "scope:shared"] },
    { "sourceTag": "type:ui", "onlyDependOnLibsWithTags": ["type:ui", "type:utils"] }
  ]
}
```

- **Every matching constraint applies.** A project tagged `scope:orders` and `type:ui` may import a
  lib only if both constraints allow it.
- **A tag no constraint names adds no limit.** Add a `team:billing` tag without a constraint and
  nothing changes, so a forgotten constraint does not show up as an error.
- **Matching nothing is different.** A project whose tags match no constraint at all may not depend
  on any lib.
- **The target needs only one listed tag.** `["scope:orders", "scope:shared"]` means either one.

**Check yourself**

<details>
<summary>A <code>scope:orders</code>, <code>type:ui</code> project imports a lib tagged <code>scope:orders</code>, <code>type:data-access</code>. Allowed?</summary>

No. The scope constraint allows it, but the type constraint does not, and both apply.

</details>

<details>
<summary>A new <code>scope:invoices</code> tag has no constraint, and the project is also <code>type:ui</code>. What limits its imports?</summary>

Only the `type:ui` constraint. It can import from any scope, and lint reports nothing about the
missing rule.

</details>

## Code generation

### Sync generator or cached task?

A **sync generator** updates committed files and runs before tasks start, so it cannot use a task's
output. Sync generators attached to a task are skipped in CI, where `nx sync:check` reports stale
files instead.

A **cached task** runs in dependency order, so it can generate from another task's output (say, a
build), and its result need not be committed.

**Check yourself**

<details>
<summary>The input to your code generator only exists after a build. Which do you use?</summary>

A cached task that depends on the build.

</details>

### Unlisted generator options

A generator's `schema.json` lists its options. The Nx command line still passes an option that is
not listed on to the generator, unless the schema sets `"additionalProperties": false`. With that
line, the run fails instead.

```json
{
  "type": "object",
  "properties": { "name": { "type": "string" } },
  "additionalProperties": false
}
```

Without it, a mistyped or unsupported option can change the output if the code, or a helper it
calls, reads it. The schema applies to the command line only: code that calls the generator function
directly skips it.

**Check yourself**

<details>
<summary>A schema lists only <code>name</code>. What decides whether <code>--folder=x</code> reaches the generator?</summary>

Whether the schema sets `additionalProperties` to `false`. If it does not, the option is passed on.

</details>
