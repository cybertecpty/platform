import { joinPathFragments } from '@nx/devkit';

/**
 * Returns the workspace-relative path of the `package.json` the `package-json`
 * generator writes for `dir`. The generator itself returns nothing, because Nx
 * runs any value a generator returns as a post-flush callback.
 */
export function getPackageJsonPath(dir: string): string {
  return joinPathFragments(dir, 'package.json');
}
