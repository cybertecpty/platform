import type { NxProjectType } from '@cybertecpty/nx-types';
import { collectProjectDependencies, isProjectOfAnyType } from '@cybertecpty/nx-utils';
import {
  createProjectGraphAsync,
  joinPathFragments,
  type ProjectGraph,
  type Tree
} from '@nx/devkit';
import { posix } from 'node:path';
import type { SyncGeneratorResult } from 'nx/src/utils/sync-generators';

const BLOCK = /\/\* sources-sync:start[^\n]*\*\/[\s\S]*?\/\* sources-sync:end \*\//;
// A string or a comment. Strings come first, so that a glob such as `'**\/*.ts'` opens no comment.
const STRING_OR_COMMENT = /(['"])(?:\\.|(?!\1)[^\\\n])*\1|\/\*[\s\S]*?\*\//g;
const END = '/* sources-sync:end */';
// A whole `@import` statement, with whatever follows it on its last line.
const IMPORT = /^@import\s[^;]*;.*$/gm;
const START = '/* sources-sync:start (written by `nx sync`, do not edit) */';
// The library types that hold components, and so the only ones whose classes Tailwind must find.
const STYLED_PROJECT_TYPES: readonly NxProjectType[] = ['core', 'feature', 'ui'];
const STYLESHEET = 'src/tailwind.css';
// Written above an import that the generator limits.
const LIMIT_COMMENT =
  "/* source('./') limits Tailwind's automatic scan to this folder. Without it, the whole workspace is scanned. */";
// An import of Tailwind that does not say where automatic scanning starts.
const UNSCOPED_IMPORT = /^(@import\s+(['"])tailwindcss\2)(?![^;]*\bsource\()/m;

/**
 * A sync generator: writes a marked block of `@source` lines in each app's `src/tailwind.css`,
 * one for every `core`, `feature` and `ui` library the app depends on, so Tailwind scans the
 * classes those libraries use. It also adds `source('./')` to the stylesheet's `tailwindcss`
 * import, unless the import has a `source(…)` already, so that automatic scanning stays
 * within the app.
 *
 * @returns The stylesheets that were out of date, or `undefined` when none were.
 * @throws When a stylesheet's markers are not exactly one start followed by one end.
 */
export async function sourcesSyncGenerator(tree: Tree): Promise<SyncGeneratorResult> {
  const graph = await createProjectGraphAsync();
  const stale: string[] = [];

  for (const { name, type, data } of Object.values(graph.nodes)) {
    const stylesheet = joinPathFragments(data.root, STYLESHEET);
    const original = type === 'app' ? tree.read(stylesheet, 'utf-8') : null;

    if (original === null) {
      continue;
    }

    // A byte-order mark would keep the first line from matching as an import.
    const content = original.replace(/^\uFEFF/, '');
    const updated = writeSourceBlock(
      limitScanToStylesheetFolder(content),
      stylesheet,
      listSourcePaths(graph, name, stylesheet)
    );

    if (updated !== original) {
      tree.write(stylesheet, updated);
      stale.push(stylesheet);
    }
  }

  return stale.length
    ? {
        outOfSyncMessage: 'Tailwind stylesheets are out of date with the libraries apps use.',
        outOfSyncDetails: stale
      }
    : undefined;
}

export default sourcesSyncGenerator;

/** Adds `source('./')` to the first `tailwindcss` import that says nothing of where to scan. */
function limitScanToStylesheetFolder(content: string): string {
  const match = UNSCOPED_IMPORT.exec(maskComments(content));

  if (!match) {
    return content;
  }

  const end = match.index + match[0].length;

  return [
    content.slice(0, match.index),
    `${LIMIT_COMMENT}\n`,
    `${content.slice(match.index, end)} source('./')`,
    content.slice(end)
  ].join('');
}

/**
 * The source folder of each `core`, `feature` and `ui` library `app` depends on, relative to its
 * stylesheet, sorted.
 */
function listSourcePaths(graph: ProjectGraph, app: string, stylesheet: string): string[] {
  return collectProjectDependencies(graph, app)
    .map(name => graph.nodes[name])
    .filter(({ data }) => isProjectOfAnyType(data, STYLED_PROJECT_TYPES))
    .map(({ data }) =>
      posix.relative(posix.dirname(stylesheet), data.sourceRoot ?? `${data.root}/src`)
    )
    .sort();
}

/**
 * Blanks every comment, newlines included, leaving all else where it was. A line that a comment
 * runs over then reads as one line.
 */
function maskComments(content: string): string {
  return content.replace(STRING_OR_COMMENT, text =>
    text.startsWith('/*') ? ' '.repeat(text.length) : text
  );
}

/**
 * Replaces the marked block in `content`, or adds one after the last `@import`. A stylesheet
 * without a block and with nothing to list is returned as it is.
 */
function writeSourceBlock(content: string, stylesheet: string, paths: string[]): string {
  const block = [START, ...paths.map(path => `@source '${path}';`), END].join('\n');

  const starts = content.split('sources-sync:start').length - 1;
  const ends = content.split(END).length - 1;

  if (starts || ends) {
    if (starts !== 1 || ends !== 1 || !BLOCK.test(content)) {
      throw new Error(
        `${stylesheet} needs one sources-sync start marker followed by one end marker. ` +
          'Delete the markers and run `nx sync`.'
      );
    }

    return content.replace(BLOCK, () => block);
  }

  if (!paths.length) {
    return content;
  }

  const lastImport = [...maskComments(content).matchAll(IMPORT)].at(-1);

  if (!lastImport) {
    return `${block}\n${content}`;
  }

  const end = lastImport.index + lastImport[0].length;

  return `${content.slice(0, end)}\n${block}${content.slice(end)}`;
}
