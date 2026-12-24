import type { Tree } from '@nx/devkit';
import { joinPathFragments } from '@nx/devkit';

/**
 * The workspace-relative path of the `.csproj` directly inside `root`.
 *
 * @throws when there is none.
 */
export function findCsproj(tree: Tree, root: string): string {
  const file = tree.children(root).find(child => child.endsWith('.csproj'));

  if (!file) {
    throw new Error(`No .csproj in ${root}.`);
  }

  return joinPathFragments(root, file);
}
