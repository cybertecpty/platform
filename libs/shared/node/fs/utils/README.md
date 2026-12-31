# node-fs-utils

Filesystem-related utilities shared across `platform:backend` (Node-only) projects.

## Contents

- **`FileArchiver`** — abstract base for building a zip or tar(.gz) archive from a set of
  in-memory/streamed sources, wrapping the `archiver` package. Two concrete strategies:
  - **`FileBufferArchiver`** — resolves with the complete archive as a `Buffer`. Simplest
    to use; memory cost scales with archive size.
  - **`FileStreamArchiver`** — resolves immediately with a `Readable` emitting archive
    bytes as they're produced. Memory use stays bounded regardless of archive size;
    prefer this for large/unbounded sources or when piping straight to another stream
    (an HTTP response, blob storage upload, etc.).

  Both take their sources as an array, in the constructor or `addSources()`, and expose
  `.zip()` / `.tar()` convenience methods with sane, fully-overridable compression defaults
  (max compression; `gzip: true` for tar), plus the lower-level `.archive(format, options)`
  for anything else.

- **`listFiles(folder)`** — lists every file under a folder on the real file system, recursively,
  as paths relative to the folder: forward-slashed on every platform, sorted, directories left
  out. Its entries are ready to use as archive entry names.

## Tests

`nx test node-fs-utils` — Vitest, exercising the real `archiver` dependency (no mocking)
and verifying output by round-tripping through `adm-zip` / `tar` (dev-only, test-only
dependencies).
