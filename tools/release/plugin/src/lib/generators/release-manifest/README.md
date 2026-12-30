# `release-manifest` generator

Writes a `release-manifest.json` for a single project so release metadata can be published
alongside the built output.

## What it does

- Resolves the target project from the workspace configuration (errors if it does not exist).
- Validates `vers` as a semantic version and `releaseDate` as a parseable date **before** writing
  anything.
- Writes a `release-manifest.json` containing `author`, `project`, `releaseDate`,
  `sourceCommit`, and `version`, with the keys in alphabetical order.
- Writes the file at the project root. `--dirPath` moves it elsewhere within the project (a `..`
  segment is rejected).
- Defaults `author` to `<git user name> (<git user email>)`, dropping the email when it is not
  configured. Falls back to `Unknown` when no name can be resolved and `--author` is not given.
- Normalizes `releaseDate` to an ISO 8601 UTC string. Defaults to the current time.
- Overwrites an existing `release-manifest.json` without prompting.
- Formats generated files unless `--skipFormat` is passed.

It does **not** touch the project's configuration. Copying the manifest into the build output is
left to each project — e.g. by adding it to the build target's `assets`.

## Usage

```bash
pnpm nx g @cybertecpty/release-plugin:release-manifest <project> <vers> --sourceCommit <commit> [options]
```

`vers` can be passed positionally or as `--vers 1.2.3`. It is not called `version` because `nx` reserves
`--version` as its own flag.

## Output

```json
{
  "author": "Jane Doe (jane@example.com)",
  "project": "types",
  "releaseDate": "2026-04-22T15:30:00.000Z",
  "sourceCommit": "abc123def4",
  "version": "1.2.3"
}
```

`author` is `<git user name> (<git user email>)` (email dropped when unset); it is `Unknown` when no
name resolves.

The file's shape is the `ReleaseManifest` schema and type exported from
[`@cybertecpty/types`](../../../../../../../libs/shared/types/src/lib/release.ts) — apps and
libraries that read the manifest at runtime should import it from there.

## Options

| Option         | Type    | Required | Default      | Notes                                                                                |
| -------------- | ------- | -------- | ------------ | ------------------------------------------------------------------------------------ |
| `project`      | string  | yes      | —            | Positional 0. Workspace project name to generate the manifest for.                   |
| `vers`         | string  | yes      | —            | Positional 1. Semantic version, stored verbatim as `version`.                        |
| `sourceCommit` | string  | yes      | —            | The commit the release was built from. Stored verbatim; a short hash is recommended. |
| `releaseDate`  | string  | no       | current time | Any value `Date` can parse. Normalized to ISO 8601 UTC.                              |
| `author`       | string  | no       | see above    | Release author.                                                                      |
| `dirPath`      | string  | no       | project root | Output directory, relative to the project root.                                      |
| `skipFormat`   | boolean | no       | `false`      | Skip formatting generated files.                                                     |

## Examples

```bash
# libs/shared/types/release-manifest.json, current git author and timestamp
pnpm nx g @cybertecpty/release-plugin:release-manifest types 1.4.0 --sourceCommit abc123def4

# an explicit author and release date
pnpm nx g @cybertecpty/release-plugin:release-manifest types 2.0.0 \
  --sourceCommit abc123def4 --author "Release Bot (bot@cybertecpty.com)" \
  --releaseDate 2026-04-22T15:30:00.000Z

# place the manifest under a subdirectory of the project
pnpm nx g @cybertecpty/release-plugin:release-manifest web 1.4.0 \
  --sourceCommit abc123def4 --dirPath public
```
