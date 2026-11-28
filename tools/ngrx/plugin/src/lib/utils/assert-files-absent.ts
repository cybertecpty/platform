import { joinPathFragments, type Tree } from '@nx/devkit';

/**
 * Throws when `{fileName}.ts` or `{fileName}.spec.ts` already exists in `targetDir`, so a rerun
 * cannot replace a signal store or signal store feature the user has edited.
 * `generateFiles` overwrites without warning.
 */
export function assertFilesAbsent(tree: Tree, targetDir: string, fileName: string): void {
  const existing = [`${fileName}.ts`, `${fileName}.spec.ts`]
    .map(file => joinPathFragments(targetDir, file))
    .filter(path => tree.exists(path));

  if (existing.length > 0) {
    throw new Error(
      `${existing.join(' and ')} already exist. Delete them first to regenerate the files, ` +
        'or pass a different `name` or `directory`.'
    );
  }
}
