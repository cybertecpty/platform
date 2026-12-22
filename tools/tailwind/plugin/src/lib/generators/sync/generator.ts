import { collectProjectDependencies } from '@cybertecpty/nx-utils';
import {
  createProjectGraphAsync,
  joinPathFragments,
  type ProjectGraph,
  type Tree
} from '@nx/devkit';
import { posix } from 'node:path';
import type { SyncGeneratorResult } from 'nx/src/utils/sync-generators';

const BLOCK = /\/\* tailwind-sync:start[^\n]*\*\/[\s\S]*?\/\* tailwind-sync:end \*\//;
const END = '/* tailwind-sync:end */';
// A whole `@import` statement, with whatever follows it on its last line.
const IMPORT = /^@import\s[^;]*;.*$/gm;
const START = '/* tailwind-sync:start (written by `nx sync`, do not edit) */';
const STYLESHEET = 'src/tailwind.css';
// An import of Tailwind that does not say where automatic scanning starts.
const UNSCOPED_IMPORT = /^(@import\s+(['"])tailwindcss\2)(?![^;]*\bsource\()/m;

/**
 * A sync generator: writes a marked block of `@source` lines in each app's `src/tailwind.css`,
 * one for every library the app depends on, so Tailwind scans the classes those libraries use. It
 * also adds `source('./')` to the stylesheet's `tailwindcss` import, unless the import has a
 * `source(…)` already, so that automatic scanning stays within the app.
 *
 * @returns The stylesheets that were out of date, or `undefined` when none were.
 * @throws When a stylesheet's markers are not exactly one start followed by one end.
 */
export async function tailwindSyncGenerator(tree: Tree): Promise<SyncGeneratorResult> {
  const graph = await createProjectGraphAsync();
  const stale: string[] = [];

  for (const { name, type, data } of Object.values(graph.nodes)) {
    const stylesheet = joinPathFragments(data.root, STYLESHEET);
    const content = type === 'app' ? tree.read(stylesheet, 'utf-8') : null;

    if (content === null) {
      continue;
    }

    const updated = writeSourceBlock(
      content.replace(UNSCOPED_IMPORT, "$1 source('./')"),
      stylesheet,
      listSourcePaths(graph, name, stylesheet)
    );

    if (updated !== content) {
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

export default tailwindSyncGenerator;

/** The source folder of each library `app` depends on, relative to its stylesheet, sorted. */
function listSourcePaths(graph: ProjectGraph, app: string, stylesheet: string): string[] {
  return collectProjectDependencies(graph, app)
    .map(name => graph.nodes[name])
    .filter(({ type }) => type === 'lib')
    .map(({ data }) =>
      posix.relative(posix.dirname(stylesheet), data.sourceRoot ?? `${data.root}/src`)
    )
    .sort();
}

/**
 * Replaces the marked block in `content`, or adds one after the last `@import`. A stylesheet
 * without a block and with nothing to list is returned as it is.
 */
function writeSourceBlock(content: string, stylesheet: string, paths: string[]): string {
  const block = [START, ...paths.map(path => `@source '${path}';`), END].join('\n');

  const starts = content.split('tailwind-sync:start').length - 1;
  const ends = content.split(END).length - 1;

  if (starts || ends) {
    if (starts !== 1 || ends !== 1 || !BLOCK.test(content)) {
      throw new Error(
        `${stylesheet} needs one tailwind-sync start marker followed by one end marker. ` +
          'Delete the markers and run `nx sync`.'
      );
    }

    return content.replace(BLOCK, () => block);
  }

  if (!paths.length) {
    return content;
  }

  const lastImport = [...content.matchAll(IMPORT)].at(-1);

  if (!lastImport) {
    return `${block}\n${content}`;
  }

  const end = lastImport.index + lastImport[0].length;

  return `${content.slice(0, end)}\n${block}${content.slice(end)}`;
}
