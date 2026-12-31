# Node.js study guide

Reading material for learning the Node.js runtime and its built-in modules. It is not a rule file
and agents do not need to load it. The examples are generic and are not tied to any particular
codebase, so they stay correct as code changes. It follows the same conventions as `dotnet.md` in
this folder.

## How entries are written

- **By topic, not by date.** Add to an existing topic before starting a new one.
- **One entry per concept:** what it is in a sentence or two, why it is used, a short generic
  example, then a few "Check yourself" questions. The answers are folded away so you can cover them
  and test recall.
- **Generic examples only.** Use made-up types such as `Order` or `Product`. Do not quote or link to
  a specific project's code, files or decision records.
- **Plain language.** Say which version introduced a feature when that helps you date it.
- **Mark anything unverified.** Say so, instead of stating it as fact.

## Files

### Opening too many files at once

The operating system limits how many files a process can hold open. Starting a read for every file
in a large folder can pass that limit, and the reads fail with `EMFILE: too many open files`:

```ts
import { readFile } from 'node:fs/promises';

// every read starts before any finishes
const all = await Promise.all(paths.map(path => readFile(path)));
```

Limit how many are in flight. Batches are the simplest way:

```ts
const contents: Buffer[] = [];

for (let start = 0; start < paths.length; start += 100) {
  const batch = paths.slice(start, start + 100);
  contents.push(...(await Promise.all(batch.map(path => readFile(path)))));
}
```

- **One at a time also works.** `readFileSync` in a loop is fine in a script or build step, but it
  blocks the event loop, so avoid it in a server.
- **`Promise.all` does not limit anything.** It only waits; the work started when each promise was
  created.
- **It depends on the machine.** The limit differs between operating systems and settings, so a
  small test folder does not show the problem.

**Check yourself**

<details>
<summary>Why does <code>Promise.all</code> over <code>paths.map(...)</code> not cap the open files?</summary>

`map` calls the function for every path at once, so every read has started before `Promise.all`
waits for any.

</details>

## Paths

### `import.meta.dirname` for paths in config files

A tool resolves a relative path against its working directory unless it says otherwise. A task runner
often starts each tool from a different folder, so `'./src/styles.css'` in a config file points at
different files depending on where the tool was started. In an ES module, `import.meta.dirname` is the
folder of the current file, so a path built from it is the same wherever the tool runs.

```ts
import { join } from 'node:path';

export default {
  stylesheet: join(import.meta.dirname, 'src/styles.css')
};
```

- **Where it exists:** ES modules in Node 20.11 and later. `__dirname` is the CommonJS equivalent and
  is not defined in an ES module.
- **Join, don't concatenate:** `join` handles the path separator on every operating system.
- **`import.meta.url`:** it holds the file's `file://` URL, which is not a path. Convert it with
  `fileURLToPath` on versions without `dirname`.

**Check yourself**

<details>
<summary>Why can <code>'./src/styles.css'</code> in a config file stop working when a tool is started from another folder?</summary>

A relative path is resolved against the working directory of the process, not the folder of the file
that mentions it.

</details>

<details>
<summary>What does <code>import.meta.dirname</code> give you that <code>import.meta.url</code> does not?</summary>

The folder as a plain path. `import.meta.url` is a `file://` URL that needs converting first.

</details>

### Keeping a path inside a folder

A path from a user can leave the folder it is meant to stay in, with `..` segments. Resolve it
first, then ask how to get from the folder to the result:

```ts
import { isAbsolute, relative, resolve, sep } from 'node:path';

function isInside(folder: string, userPath: string): boolean {
  const route = relative(folder, resolve(folder, userPath));

  return route !== '..' && !route.startsWith(`..${sep}`) && !isAbsolute(route);
}

isInside('/srv/files', 'reports/a.txt'); // true
isInside('/srv/files', '../secret.txt'); // false
isInside('/srv/files', '/etc/passwd'); // false
```

- **`join` and `resolve` differ on absolute segments.** `join('/srv/files', '/etc')` gives
  `/srv/files/etc`, while `resolve('/srv/files', '/etc')` gives `/etc`.
- **Do not test with a string prefix.** `/srv/files-old` starts with `/srv/files` but is a different
  folder.
- **This compares text only.** A symbolic link (or a Windows junction) inside the folder can point
  outside it. To catch that, compare `fs.realpath` of both, using the nearest existing parent when
  the target does not exist yet.

**Check yourself**

<details>
<summary>Why check <code>route.startsWith(`..${sep}`)</code> instead of <code>startsWith('..')</code>?</summary>

A file or folder can be named `..drafts`. It is inside the folder, and only a whole `..` segment
leaves it.

</details>
