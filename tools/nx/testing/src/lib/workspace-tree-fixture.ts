import type { Tree } from '@nx/devkit';
import { updateJson, writeJson } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import type { TsConfigJson } from 'type-fest';

export interface CreateWorkspaceTreeFixtureOptions {
  /** `compilerOptions.paths` entries to seed `tsconfig.base.json` with. */
  tsConfigPaths?: Record<string, string[]>;
}

/**
 * Build an empty workspace `Tree` fixture for generator specs, with
 * `tsconfig.base.json` paths seeded from the given entries. It formats with Prettier, as this
 * workspace does: Nx configures its empty tree for oxfmt, which is not installed.
 */
export const createWorkspaceTreeFixture = ({
  tsConfigPaths = {}
}: CreateWorkspaceTreeFixtureOptions = {}): Tree => {
  const tree = createTreeWithEmptyWorkspace();

  tree.delete('.oxfmtrc.json');
  writeJson(tree, '.prettierrc', { singleQuote: true });

  updateJson<TsConfigJson>(tree, 'tsconfig.base.json', json => ({
    ...json,
    compilerOptions: { ...json.compilerOptions, paths: tsConfigPaths }
  }));

  return tree;
};
