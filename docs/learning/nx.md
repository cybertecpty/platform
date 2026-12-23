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
